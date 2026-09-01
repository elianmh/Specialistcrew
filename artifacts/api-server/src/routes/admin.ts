import { Router } from "express";
import { db, usersTable, projectsTable, tasksTable, projectRequestsTable, invoicesTable, faqQuestionsTable, faqItemsTable, visitorSessionsTable, visitorEventsTable, pipelineStagesTable, metaAdsResultsTable, sitemapTimestampsTable, adminAuditLogsTable } from "@workspace/db";
import { sendInvoiceNotification, sendTeamUserWelcome } from "../lib/email";
import { eq, asc, desc } from "drizzle-orm";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import { clerkClient } from "@clerk/express";
import { requireAuth, requireAdmin, requirePermission } from "../middleware/auth";

const router = Router();

router.use(requireAuth);

/* ── Me (role check — available to any authenticated user) ── */
router.get("/me", (req, res) => {
  res.json({ user: req.authedUser });
});

router.use(requireAdmin);

function permissionForAdminPath(path: string): string | null {
  if (path.startsWith("/team-users") || path.startsWith("/audit-log")) return "users";
  if (path.startsWith("/users") || path.startsWith("/projects") || path.startsWith("/tasks")) return "clients";
  if (path.startsWith("/requests")) return "requests";
  if (path.startsWith("/invoices")) return "invoices";
  if (path.startsWith("/faq")) return "faq";
  if (path.startsWith("/analytics")) return "analytics";
  if (path.startsWith("/pipeline-stages")) return "leads";
  if (path.startsWith("/meta-ads-results")) return "meta_ads";
  return null;
}

router.use((req, res, next) => {
  const permission = permissionForAdminPath(req.path);
  if (!permission) {
    next();
    return;
  }
  requirePermission(permission)(req, res, next);
});

const VALID_ADMIN_PERMISSIONS = [
  "analytics", "leads", "contacts", "clients", "requests", "invoices",
  "faq", "portfolio", "meta_ads", "card", "notifications", "users",
] as const;

function normalizePermissions(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return [...new Set(input.filter((item): item is string =>
    typeof item === "string" && VALID_ADMIN_PERMISSIONS.includes(item as typeof VALID_ADMIN_PERMISSIONS[number])
  ))];
}

function parseStoredPermissions(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/* ── Team users & audit ── */

router.get("/team-users", async (req, res) => {
  try {
    const users = await db.query.usersTable.findMany({
      where: eq(usersTable.role, "ADMIN"),
      orderBy: (u, { desc }) => [desc(u.createdAt)],
    });
    res.json({
      users: users.map(({ passwordHash: _passwordHash, permissions, ...user }) => ({
        ...user,
        permissions: parseStoredPermissions(permissions),
        isOwner: parseStoredPermissions(permissions).length === 0,
      })),
    });
  } catch (err) {
    req.log.error({ err }, "team users list error");
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/team-users", async (req, res) => {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const permissions = normalizePermissions(req.body.permissions);
  const sendWelcomeEmail = req.body.sendWelcomeEmail !== false;
  if (!name || !email || !email.includes("@") || password.length < 8 || permissions.length === 0) {
    res.status(400).json({ error: "Name, valid email, password of at least 8 characters, and one permission are required" });
    return;
  }

  try {
    const existing = await db.query.usersTable.findFirst({ where: eq(usersTable.email, email) });
    if (existing?.role === "ADMIN") {
      res.status(409).json({ error: "A team user already exists with that email" });
      return;
    }

    const existingClerk = await clerkClient.users.getUserList({ emailAddress: [email], limit: 1 });
    let clerkUser = existingClerk.data[0];
    let createdClerkUser = false;
    if (!clerkUser) {
      const nameParts = name.split(/\s+/);
      clerkUser = await clerkClient.users.createUser({
        emailAddress: [email],
        password,
        firstName: nameParts[0],
        lastName: nameParts.slice(1).join(" ") || undefined,
      });
      createdClerkUser = true;
    }

    try {
      if (existing) {
        await db.update(usersTable).set({
          clerkId: clerkUser.id,
          name,
          role: "ADMIN",
          permissions: JSON.stringify(permissions),
          active: true,
        }).where(eq(usersTable.id, existing.id));
      } else {
        await db.insert(usersTable).values({
          id: randomUUID(),
          clerkId: clerkUser.id,
          email,
          name,
          role: "ADMIN",
          permissions: JSON.stringify(permissions),
          active: true,
        });
      }
    } catch (dbError) {
      if (createdClerkUser) await clerkClient.users.deleteUser(clerkUser.id).catch(() => undefined);
      throw dbError;
    }

    let emailSent = false;
    if (sendWelcomeEmail) {
      try {
        await sendTeamUserWelcome({
          name,
          email,
          password: createdClerkUser ? password : undefined,
        });
        emailSent = true;
      } catch (emailError) {
        req.log.error({ err: emailError, email }, "team user welcome email error");
      }
    }

    res.status(201).json({ ok: true, emailSent });
  } catch (err) {
    req.log.error({ err }, "team user create error");
    const clerkErrors = typeof err === "object" && err !== null && "errors" in err
      ? (err as { errors?: Array<{ longMessage?: string; message?: string }> }).errors
      : undefined;
    const message = clerkErrors?.[0]?.longMessage
      || clerkErrors?.[0]?.message
      || (err instanceof Error ? err.message : "Server error");
    const status = typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status?: number }).status)
      : 500;
    res.status(status >= 400 && status < 500 ? status : 500).json({ error: message });
  }
});

router.patch("/team-users/:id", async (req, res) => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (id === req.authedUser!.id) {
    res.status(400).json({ error: "You cannot change your own access from this panel" });
    return;
  }
  try {
    const target = await db.query.usersTable.findFirst({ where: eq(usersTable.id, id) });
    if (!target || target.role !== "ADMIN") {
      res.status(404).json({ error: "Team user not found" });
      return;
    }
    if (req.authedUser!.permissions.length > 0 && parseStoredPermissions(target.permissions).length === 0) {
      res.status(403).json({ error: "Only the owner can change another owner account" });
      return;
    }

    const updates: Record<string, unknown> = {};
    if (req.body.permissions !== undefined) {
      const permissions = normalizePermissions(req.body.permissions);
      if (permissions.length === 0) {
        res.status(400).json({ error: "Select at least one permission" });
        return;
      }
      updates.permissions = JSON.stringify(permissions);
    }
    if (typeof req.body.active === "boolean") updates.active = req.body.active;
    if (typeof req.body.name === "string" && req.body.name.trim()) updates.name = req.body.name.trim();
    await db.update(usersTable).set(updates).where(eq(usersTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "team user update error");
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/audit-log", async (req, res) => {
  const rawLimit = Number(req.query.limit ?? 100);
  const limit = Number.isFinite(rawLimit) ? Math.min(250, Math.max(1, Math.floor(rawLimit))) : 100;
  try {
    const entries = await db.select().from(adminAuditLogsTable)
      .orderBy(desc(adminAuditLogsTable.createdAt))
      .limit(limit);
    res.json({ entries });
  } catch (err) {
    req.log.error({ err }, "admin audit list error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Users ── */

router.get("/users", async (req, res) => {
  try {
    const users = await db.query.usersTable.findMany({
      with: {
        chats: true,
        projects: { with: { tasks: true } },
      },
      orderBy: (u, { desc }) => [desc(u.createdAt)],
    });
    const safeUsers = users.map(({ passwordHash: _ph, ...u }) => u);
    res.json({ users: safeUsers });
  } catch (err) {
    req.log.error({ err }, "admin users error");
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/users", async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    res.status(400).json({ error: "name, email and password are required" });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: "Password must be at least 6 characters" });
    return;
  }
  try {
    const existing = await db.query.usersTable.findFirst({ where: eq(usersTable.email, email) });
    if (existing) {
      res.status(409).json({ error: "An account already exists with that email" });
      return;
    }
    const hash = await bcrypt.hash(password, 10);
    const id = randomUUID();
    await db.insert(usersTable).values({ id, email, name, passwordHash: hash, role: "USER" });
    res.status(201).json({ ok: true, userId: id });
  } catch (err) {
    req.log.error({ err }, "create user error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Projects & Tasks ── */

router.post("/projects", async (req, res) => {
  const { userId, title, tasks: taskTitles } = req.body;
  if (!userId || !title) {
    res.status(400).json({ error: "userId and title required" });
    return;
  }
  try {
    const projectId = randomUUID();
    await db.insert(projectsTable).values({ id: projectId, userId, title });
    const defaultTasks: string[] = taskTitles && taskTitles.length > 0
      ? taskTitles
      : ["Discovery Call", "UX/UI Design", "Development Phase", "QA & Launch"];
    for (const taskTitle of defaultTasks) {
      await db.insert(tasksTable).values({ id: randomUUID(), projectId, title: taskTitle, completed: false });
    }
    res.json({ ok: true, projectId });
  } catch (err) {
    req.log.error({ err }, "create project error");
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/projects/:projectId", async (req, res) => {
  const { projectId } = req.params;
  try {
    await db.delete(projectsTable).where(eq(projectsTable.id, projectId));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "delete project error");
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/projects/:projectId/tasks", async (req, res) => {
  const { projectId } = req.params;
  const { title } = req.body;
  if (!title) {
    res.status(400).json({ error: "title required" });
    return;
  }
  try {
    const taskId = randomUUID();
    await db.insert(tasksTable).values({ id: taskId, projectId, title, completed: false });
    res.json({ ok: true, taskId });
  } catch (err) {
    req.log.error({ err }, "add task error");
    res.status(500).json({ error: "Server error" });
  }
});

router.patch("/tasks/:taskId", async (req, res) => {
  const { taskId } = req.params;
  const { completed, title } = req.body;
  try {
    const update: Record<string, unknown> = {};
    if (completed !== undefined) update.completed = completed;
    if (title !== undefined) update.title = title;
    await db.update(tasksTable).set(update).where(eq(tasksTable.id, taskId));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "toggle task error");
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/tasks/:taskId", async (req, res) => {
  const { taskId } = req.params;
  try {
    await db.delete(tasksTable).where(eq(tasksTable.id, taskId));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "delete task error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Invoices ── */

router.get("/invoices", async (req, res) => {
  try {
    const invoices = await db.query.invoicesTable.findMany({
      orderBy: (i, { desc }) => [desc(i.createdAt)],
    });
    res.json({ invoices });
  } catch (err) {
    req.log.error({ err }, "admin invoices error");
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/invoices", async (req, res) => {
  const { clientName, clientEmail, title, amount, currency, status, dueDate, notes, userId } = req.body;
  const sendEmail = req.body.sendEmail === true;
  if (!clientName || !title) {
    res.status(400).json({ error: "clientName and title are required" });
    return;
  }
  try {
    const id = randomUUID();
    await db.insert(invoicesTable).values({
      id,
      userId: userId || null,
      clientName,
      clientEmail: clientEmail || "",
      title,
      amount: String(amount || "0"),
      currency: currency || "USD",
      status: status || "DRAFT",
      dueDate: dueDate || "",
      notes: notes || "",
    });
    let emailSent = false;
    if (sendEmail && clientEmail) {
      try {
        await sendInvoiceNotification(
          { name: clientName, email: clientEmail },
          { title, amount: amount || "0", currency: currency || "USD", dueDate: dueDate || null },
        );
        emailSent = true;
      } catch (emailError) {
        req.log.error({ err: emailError, invoiceId: id }, "invoice email error");
      }
    }

    res.status(201).json({ ok: true, id, emailSent });
  } catch (err) {
    req.log.error({ err }, "create invoice error");
    res.status(500).json({ error: "Server error" });
  }
});

router.patch("/invoices/:id", async (req, res) => {
  const { id } = req.params;
  const { status, clientName, clientEmail, title, amount, currency, dueDate, notes } = req.body;
  try {
    const update: Record<string, unknown> = {};
    if (status !== undefined) update.status = status;
    if (clientName !== undefined) update.clientName = clientName;
    if (clientEmail !== undefined) update.clientEmail = clientEmail;
    if (title !== undefined) update.title = title;
    if (amount !== undefined) update.amount = String(amount);
    if (currency !== undefined) update.currency = currency;
    if (dueDate !== undefined) update.dueDate = dueDate;
    if (notes !== undefined) update.notes = notes;
    await db.update(invoicesTable).set(update).where(eq(invoicesTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "update invoice error");
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/invoices/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await db.delete(invoicesTable).where(eq(invoicesTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "delete invoice error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Project Requests ── */

router.get("/requests", async (req, res) => {
  try {
    const requests = await db
      .select({
        id: projectRequestsTable.id,
        title: projectRequestsTable.title,
        type: projectRequestsTable.type,
        description: projectRequestsTable.description,
        budget: projectRequestsTable.budget,
        timeline: projectRequestsTable.timeline,
        status: projectRequestsTable.status,
        createdAt: projectRequestsTable.createdAt,
        userId: projectRequestsTable.userId,
        userName: usersTable.name,
        userEmail: usersTable.email,
      })
      .from(projectRequestsTable)
      .leftJoin(usersTable, eq(projectRequestsTable.userId, usersTable.id))
      .orderBy(projectRequestsTable.createdAt);

    res.json({ requests });
  } catch (err) {
    req.log.error({ err }, "admin requests error");
    res.status(500).json({ error: "Server error" });
  }
});

router.patch("/requests/:id", async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const valid = ["PENDING", "REVIEWED", "APPROVED", "REJECTED"];
  if (!valid.includes(status)) {
    res.status(400).json({ error: "Invalid status" });
    return;
  }
  try {
    await db.update(projectRequestsTable).set({ status }).where(eq(projectRequestsTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "update request status error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── FAQ Items (admin-managed content shown on /faq page) ── */

router.get("/faq/items", async (req, res) => {
  try {
    const items = await db.query.faqItemsTable.findMany({
      orderBy: [asc(faqItemsTable.sortOrder), asc(faqItemsTable.createdAt)],
    });
    res.json({ items });
  } catch (err) {
    req.log.error({ err }, "admin faq items list error");
    res.status(500).json({ error: "Server error" });
  }
});

/** Bumps the sitemap_timestamps row for a section so /sitemap.xml reflects the change. */
async function bumpSitemapSection(section: string): Promise<void> {
  const now = new Date();
  await db
    .insert(sitemapTimestampsTable)
    .values({ section, lastModified: now })
    .onConflictDoUpdate({
      target: sitemapTimestampsTable.section,
      set: { lastModified: now },
    });
}

router.post("/faq/items", async (req, res) => {
  const { category, question, answer, sortOrder } = req.body;
  if (!category?.trim() || !question?.trim() || !answer?.trim()) {
    res.status(400).json({ error: "category, question and answer are required" });
    return;
  }
  try {
    const id = randomUUID();
    const now = new Date();
    await db.insert(faqItemsTable).values({
      id, category: category.trim(), question: question.trim(),
      answer: answer.trim(), sortOrder: String(sortOrder ?? "0"), active: true,
      updatedAt: now,
    });
    await bumpSitemapSection("faq");
    res.status(201).json({ ok: true, id });
  } catch (err) {
    req.log.error({ err }, "admin faq item create error");
    res.status(500).json({ error: "Server error" });
  }
});

router.patch("/faq/items/:id", async (req, res) => {
  const { id } = req.params;
  const { category, question, answer, sortOrder, active } = req.body;
  try {
    const update: Record<string, unknown> = { updatedAt: new Date() };
    if (category !== undefined) update.category = category;
    if (question !== undefined) update.question = question;
    if (answer !== undefined) update.answer = answer;
    if (sortOrder !== undefined) update.sortOrder = String(sortOrder);
    if (active !== undefined) update.active = active;
    await db.update(faqItemsTable).set(update).where(eq(faqItemsTable.id, id));
    await bumpSitemapSection("faq");
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "admin faq item update error");
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/faq/items/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await db.delete(faqItemsTable).where(eq(faqItemsTable.id, id));
    // Bump the timestamp even on delete — MAX(updatedAt) cannot represent deletion
    await bumpSitemapSection("faq");
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "admin faq item delete error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── FAQ Questions ── */

router.get("/faq", async (req, res) => {
  try {
    const questions = await db.query.faqQuestionsTable.findMany({
      orderBy: (q, { desc }) => [desc(q.createdAt)],
    });
    res.json({ questions });
  } catch (err) {
    req.log.error({ err }, "admin faq list error");
    res.status(500).json({ error: "Server error" });
  }
});

router.patch("/faq/:id", async (req, res) => {
  const { id } = req.params;
  const { answer } = req.body;
  if (!answer || typeof answer !== "string" || !answer.trim()) {
    res.status(400).json({ error: "Answer is required" });
    return;
  }
  try {
    await db
      .update(faqQuestionsTable)
      .set({ answer: answer.trim(), status: "ANSWERED", answeredAt: new Date() })
      .where(eq(faqQuestionsTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "admin faq answer error");
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/faq/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await db.delete(faqQuestionsTable).where(eq(faqQuestionsTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "admin faq delete error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Visitor Analytics ── */

router.get("/analytics", async (req, res) => {
  try {
    const [sessions, events] = await Promise.all([
      db.query.visitorSessionsTable.findMany({
        orderBy: [desc(visitorSessionsTable.lastSeen)],
      }),
      db.query.visitorEventsTable.findMany({
        orderBy: [desc(visitorEventsTable.createdAt)],
        limit: 2000,
      }),
    ]);

    const now   = Date.now();
    const ms7   = 7  * 24 * 60 * 60 * 1000;
    const ms30  = 30 * 24 * 60 * 60 * 1000;
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);

    const stats = {
      uniqueVisitors:   sessions.length,
      visitorsLast7:    sessions.filter(s => s.lastSeen.getTime() > now - ms7).length,
      visitorsLast30:   sessions.filter(s => s.lastSeen.getTime() > now - ms30).length,
      visitorsToday:    sessions.filter(s => s.lastSeen >= todayStart).length,
      totalPageViews:   sessions.reduce((a, s) => a + s.pageViews, 0),
      totalEvents:      sessions.reduce((a, s) => a + s.totalEvents, 0),
      identified:       sessions.filter(s => s.userEmail).length,
    };

    // Top pages
    const pageBucket: Record<string, number> = {};
    events.filter(e => e.event === "page_view").forEach(e => {
      pageBucket[e.page] = (pageBucket[e.page] || 0) + 1;
    });
    const topPages = Object.entries(pageBucket)
      .sort(([, a], [, b]) => b - a).slice(0, 8)
      .map(([page, count]) => ({ page, count }));

    // Top events (by type)
    const evtBucket: Record<string, number> = {};
    events.forEach(e => { evtBucket[e.event] = (evtBucket[e.event] || 0) + 1; });
    const topEvents = Object.entries(evtBucket)
      .sort(([, a], [, b]) => b - a).slice(0, 10)
      .map(([event, count]) => ({ event, count }));

    // Traffic sources (referrer domain)
    const refBucket: Record<string, number> = {};
    sessions.filter(s => s.referrer).forEach(s => {
      try {
        const host = new URL(s.referrer!).hostname.replace(/^www\./, "");
        refBucket[host] = (refBucket[host] || 0) + 1;
      } catch { refBucket[s.referrer!] = (refBucket[s.referrer!] || 0) + 1; }
    });
    // Direct traffic
    const direct = sessions.filter(s => !s.referrer).length;
    if (direct > 0) refBucket["Direct / None"] = direct;
    const topSources = Object.entries(refBucket)
      .sort(([, a], [, b]) => b - a).slice(0, 8)
      .map(([source, count]) => ({ source, count }));

    // UTM campaigns
    const utmBucket: Record<string, number> = {};
    sessions.filter(s => s.utmSource).forEach(s => {
      const key = [s.utmSource, s.utmMedium, s.utmCampaign].filter(Boolean).join(" / ");
      utmBucket[key] = (utmBucket[key] || 0) + 1;
    });
    const topUtm = Object.entries(utmBucket)
      .sort(([, a], [, b]) => b - a).slice(0, 6)
      .map(([campaign, count]) => ({ campaign, count }));

    // Device breakdown
    const deviceBucket: Record<string, number> = {};
    sessions.forEach(s => {
      const d = s.device || "unknown";
      deviceBucket[d] = (deviceBucket[d] || 0) + 1;
    });

    // Recent events feed (last 30)
    const recentFeed = events.slice(0, 30).map(e => ({
      event:     e.event,
      page:      e.page,
      visitorId: e.visitorId,
      createdAt: e.createdAt,
    }));

    res.json({ stats, topPages, topEvents, topSources, topUtm, deviceBucket, recentFeed });
  } catch (err) {
    req.log.error({ err }, "analytics overview error");
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/analytics/visitors", async (req, res) => {
  try {
    const visitors = await db.query.visitorSessionsTable.findMany({
      orderBy: [desc(visitorSessionsTable.lastSeen)],
    });
    res.json({ visitors });
  } catch (err) {
    req.log.error({ err }, "analytics visitors error");
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/analytics/visitor/:visitorId", async (req, res) => {
  const { visitorId } = req.params;
  try {
    const [session, events] = await Promise.all([
      db.query.visitorSessionsTable.findFirst({
        where: eq(visitorSessionsTable.visitorId, visitorId),
      }),
      db.query.visitorEventsTable.findMany({
        where: eq(visitorEventsTable.visitorId, visitorId),
        orderBy: [desc(visitorEventsTable.createdAt)],
      }),
    ]);
    res.json({ session, events });
  } catch (err) {
    req.log.error({ err }, "analytics visitor detail error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Pipeline stages ── */

const DEFAULT_STAGES = [
  { id: "NEW",       label: "New Lead",  color: "#22c55e", sortOrder: 0 },
  { id: "CONTACTED", label: "Contacted", color: "#3b82f6", sortOrder: 1 },
  { id: "QUALIFIED", label: "Qualified", color: "#f59e0b", sortOrder: 2 },
  { id: "WON",       label: "Won",       color: "#ef4444", sortOrder: 3 },
  { id: "LOST",      label: "Lost",      color: "#6b7280", sortOrder: 4 },
];

router.get("/pipeline-stages", async (req, res) => {
  try {
    let rows = await db.select().from(pipelineStagesTable).orderBy(asc(pipelineStagesTable.sortOrder));
    // Seed defaults if table is empty
    if (rows.length === 0) {
      await db.insert(pipelineStagesTable).values(DEFAULT_STAGES);
      rows = await db.select().from(pipelineStagesTable).orderBy(asc(pipelineStagesTable.sortOrder));
    }
    res.json({ stages: rows });
  } catch (err) {
    req.log.error({ err }, "pipeline stages get error");
    res.status(500).json({ error: "Server error" });
  }
});

router.put("/pipeline-stages", async (req, res) => {
  const { stages } = req.body as { stages: { id: string; label: string; color: string }[] };
  if (!Array.isArray(stages) || stages.length === 0) {
    res.status(400).json({ error: "stages array required" }); return;
  }
  try {
    // Replace all rows atomically
    await db.delete(pipelineStagesTable);
    await db.insert(pipelineStagesTable).values(
      stages.map((s, i) => ({
        id: s.id,
        label: s.label,
        color: s.color,
        sortOrder: i,
      }))
    );
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "pipeline stages put error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Meta Ads Results ── */

router.get("/meta-ads-results", async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(metaAdsResultsTable)
      .orderBy(asc(metaAdsResultsTable.sortOrder), asc(metaAdsResultsTable.createdAt));
    res.json({ rows });
  } catch (err) {
    req.log.error({ err }, "meta ads results get error");
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/meta-ads-results", async (req, res) => {
  const { sector, reach, impressions, clicks, ctr, conversions, spend, imageUrl, sortOrder } = req.body as {
    sector: string; reach?: string; impressions?: string; clicks?: string;
    ctr?: string; conversions?: string; spend?: string; imageUrl?: string; sortOrder?: number;
  };
  if (!sector?.trim()) {
    res.status(400).json({ error: "sector is required" }); return;
  }
  try {
    const id = randomUUID();
    await db.insert(metaAdsResultsTable).values({
      id, sector: sector.trim(),
      reach: reach || "", impressions: impressions || "",
      clicks: clicks || "", ctr: ctr || "",
      conversions: conversions || "", spend: spend || "",
      imageUrl: imageUrl || "",
      sortOrder: sortOrder ?? 0,
    });
    res.status(201).json({ ok: true, id });
  } catch (err) {
    req.log.error({ err }, "meta ads results post error");
    res.status(500).json({ error: "Server error" });
  }
});

router.patch("/meta-ads-results/:id", async (req, res) => {
  const { id } = req.params;
  const { sector, reach, impressions, clicks, ctr, conversions, spend, imageUrl, sortOrder } = req.body as Partial<{
    sector: string; reach: string; impressions: string; clicks: string;
    ctr: string; conversions: string; spend: string; imageUrl: string; sortOrder: number;
  }>;
  try {
    await db.update(metaAdsResultsTable).set({
      ...(sector !== undefined && { sector }),
      ...(reach !== undefined && { reach }),
      ...(impressions !== undefined && { impressions }),
      ...(clicks !== undefined && { clicks }),
      ...(ctr !== undefined && { ctr }),
      ...(conversions !== undefined && { conversions }),
      ...(spend !== undefined && { spend }),
      ...(imageUrl !== undefined && { imageUrl }),
      ...(sortOrder !== undefined && { sortOrder }),
    }).where(eq(metaAdsResultsTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "meta ads results patch error");
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/meta-ads-results/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await db.delete(metaAdsResultsTable).where(eq(metaAdsResultsTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "meta ads results delete error");
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
