import { Router } from "express";
import { db, usersTable, projectsTable, tasksTable, projectRequestsTable, invoicesTable, faqQuestionsTable, faqItemsTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import { requireAuth, requireAdmin } from "../middleware/auth";

const router = Router();

router.use(requireAuth);
router.use(requireAdmin);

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
    res.status(201).json({ ok: true, id });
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

router.post("/faq/items", async (req, res) => {
  const { category, question, answer, sortOrder } = req.body;
  if (!category?.trim() || !question?.trim() || !answer?.trim()) {
    res.status(400).json({ error: "category, question and answer are required" });
    return;
  }
  try {
    const id = randomUUID();
    await db.insert(faqItemsTable).values({
      id, category: category.trim(), question: question.trim(),
      answer: answer.trim(), sortOrder: String(sortOrder ?? "0"), active: true,
    });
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
    const update: Record<string, unknown> = {};
    if (category !== undefined) update.category = category;
    if (question !== undefined) update.question = question;
    if (answer !== undefined) update.answer = answer;
    if (sortOrder !== undefined) update.sortOrder = String(sortOrder);
    if (active !== undefined) update.active = active;
    await db.update(faqItemsTable).set(update).where(eq(faqItemsTable.id, id));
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

export default router;
