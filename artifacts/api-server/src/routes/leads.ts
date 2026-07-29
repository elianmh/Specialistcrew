import { Router } from "express";
import { db, leadsTable, projectRequestsTable, usersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { randomUUID } from "crypto";
import { requireAuth, requireAdmin } from "../middleware/auth";

const STAGES  = ["NEW", "CONTACTED", "QUALIFIED", "WON", "LOST"] as const;
const SOURCES = ["MANUAL", "ADVERTISING", "FORM", "PROJECT_REQUEST", "REFERRAL", "OTHER"] as const;

const router = Router();
router.use(requireAuth);
router.use(requireAdmin);

/* ── List ── */
router.get("/", async (req, res) => {
  try {
    const leads = await db.query.leadsTable.findMany({
      orderBy: (l, { desc }) => [desc(l.createdAt)],
    });
    res.json({ leads });
  } catch (err) {
    req.log.error({ err }, "list leads error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Create ── */
router.post("/", async (req, res) => {
  const {
    name, email, phone, company, notes, source, stage,
    opportunityName, value, status, service, budget, timeframe, tags, customFields,
  } = req.body;
  if (!name || typeof name !== "string" || !name.trim()) {
    res.status(400).json({ error: "Name is required" });
    return;
  }
  const finalSource = SOURCES.includes(source) ? source : "MANUAL";
  const finalStage  = STAGES.includes(stage)   ? stage  : "NEW";

  try {
    const id = randomUUID();
    await db.insert(leadsTable).values({
      id,
      name: name.trim(),
      email:           email           || null,
      phone:           phone           || null,
      company:         company         || null,
      opportunityName: opportunityName || "",
      value:           value           || "0",
      status:          status          || "OPEN",
      source:          finalSource,
      stage:           finalStage,
      notes:           notes           || "",
      service:         service         || "",
      budget:          budget          || "",
      timeframe:       timeframe       || "",
      tags:            tags            || "",
      customFields:    customFields    || "{}",
    });
    const lead = await db.query.leadsTable.findFirst({ where: eq(leadsTable.id, id) });
    res.status(201).json({ lead });
  } catch (err) {
    req.log.error({ err }, "create lead error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Convert a Project Request into a Lead ── */
router.post("/from-request/:requestId", async (req, res) => {
  const { requestId } = req.params;
  try {
    const rows = await db
      .select({
        id: projectRequestsTable.id,
        title: projectRequestsTable.title,
        type: projectRequestsTable.type,
        description: projectRequestsTable.description,
        budget: projectRequestsTable.budget,
        timeline: projectRequestsTable.timeline,
        userId: projectRequestsTable.userId,
        createdAt: projectRequestsTable.createdAt,
        userName: usersTable.name,
        userEmail: usersTable.email,
      })
      .from(projectRequestsTable)
      .leftJoin(usersTable, eq(projectRequestsTable.userId, usersTable.id))
      .where(eq(projectRequestsTable.id, requestId));

    if (!rows.length) {
      res.status(404).json({ error: "Request not found" });
      return;
    }
    const r = rows[0];

    // Check if a lead already exists for this request
    const existing = await db.query.leadsTable.findFirst({
      where: eq(leadsTable.notes, `__request:${requestId}`),
    });
    if (existing) {
      res.json({ lead: existing, alreadyExists: true });
      return;
    }

    const id = randomUUID();
    await db.insert(leadsTable).values({
      id,
      name:            r.userName  || "Portal User",
      email:           r.userEmail || null,
      phone:           null,
      company:         null,
      opportunityName: r.title,
      value:           "0",
      status:          "OPEN",
      source:          "PROJECT_REQUEST",
      stage:           "NEW",
      notes:           `__request:${requestId}\n${r.description || ""}`,
      service:         r.type      || "",
      budget:          r.budget    || "",
      timeframe:       r.timeline  || "",
      tags:            "",
      customFields:    "{}",
    });
    const lead = await db.query.leadsTable.findFirst({ where: eq(leadsTable.id, id) });
    res.status(201).json({ lead });
  } catch (err) {
    req.log.error({ err }, "convert request to lead error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Update ── */
router.patch("/:id", async (req, res) => {
  const { id } = req.params;
  const {
    name, email, phone, company, notes, stage,
    opportunityName, value, status, service, budget, timeframe, tags, customFields,
  } = req.body;

  if (stage !== undefined && !STAGES.includes(stage)) {
    res.status(400).json({ error: "Invalid stage" });
    return;
  }

  try {
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (name            !== undefined) updates.name            = name;
    if (email           !== undefined) updates.email           = email;
    if (phone           !== undefined) updates.phone           = phone;
    if (company         !== undefined) updates.company         = company;
    if (notes           !== undefined) updates.notes           = notes;
    if (stage           !== undefined) updates.stage           = stage;
    if (opportunityName !== undefined) updates.opportunityName = opportunityName;
    if (value           !== undefined) updates.value           = value;
    if (status          !== undefined) updates.status          = status;
    if (service         !== undefined) updates.service         = service;
    if (budget          !== undefined) updates.budget          = budget;
    if (timeframe       !== undefined) updates.timeframe       = timeframe;
    if (tags            !== undefined) updates.tags            = tags;
    if (customFields    !== undefined) updates.customFields    = customFields;

    await db.update(leadsTable).set(updates).where(eq(leadsTable.id, id));
    const lead = await db.query.leadsTable.findFirst({ where: eq(leadsTable.id, id) });
    if (!lead) { res.status(404).json({ error: "Lead not found" }); return; }
    res.json({ lead });
  } catch (err) {
    req.log.error({ err }, "update lead error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Delete ── */
router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await db.delete(leadsTable).where(eq(leadsTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "delete lead error");
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
