import { Router } from "express";
import { db, leadsTable, leadActivitiesTable, projectRequestsTable, usersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { randomUUID } from "crypto";
import { requireAuth, requireAdmin, requirePermission } from "../middleware/auth";
import { upsertContactFromLead } from "./contacts";
import { sendLeadConfirmation, sendLeadNotification } from "../lib/email";

/* ── Field labels for activity log ── */
const FIELD_LABELS: Record<string, string> = {
  name: "Contact name", email: "Email", phone: "Phone", company: "Business name",
  opportunityName: "Opportunity name", value: "Deal value", status: "Status",
  stage: "Stage", source: "Source", service: "Service", budget: "Budget",
  timeframe: "Timeline", tags: "Tags", notes: "Notes", customFields: "Custom fields",
};

interface Actor { id: string; name: string | null; }

async function logActivity(
  leadId: string,
  event: string,
  actor?: Actor | null,
  field?: string,
  oldValue?: string | null,
  newValue?: string | null,
) {
  await db.insert(leadActivitiesTable).values({
    id:        randomUUID(),
    leadId,
    event,
    field:     field          ?? null,
    oldValue:  oldValue       ?? null,
    newValue:  newValue       ?? null,
    actorId:   actor?.id      ?? null,
    actorName: actor?.name    ?? null,
  });
}

const STAGES  = ["NEW", "CONTACTED", "QUALIFIED", "WON", "LOST"] as const;
const SOURCES = ["MANUAL", "ADVERTISING", "FORM", "PROJECT_REQUEST", "REFERRAL", "OTHER"] as const;

const router = Router();
router.use(requireAuth);
router.use(requireAdmin);
router.use(requirePermission("leads"));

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
  const finalStage  = stage || "NEW"; // accept custom stage IDs from pipelineStagesTable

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
    await logActivity(id, "created", req.authedUser ?? null);
    const lead = await db.query.leadsTable.findFirst({ where: eq(leadsTable.id, id) });
    if (lead) await upsertContactFromLead(lead).catch(() => {}); // sync contact silently

    // Send emails — fire and forget, never block the response
    const isPublicSubmission = !req.authedUser;
    if (isPublicSubmission) {
      sendLeadConfirmation({ name: name.trim(), email: email || null, phone, service, budget, timeframe }).catch(() => {});
      sendLeadNotification({ name: name.trim(), email: email || null, phone, company, service, budget, timeframe, source: finalSource, notes }).catch(() => {});
    }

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
    await logActivity(id, "created", req.authedUser ?? null);
    const lead = await db.query.leadsTable.findFirst({ where: eq(leadsTable.id, id) });
    if (lead) await upsertContactFromLead(lead).catch(() => {}); // sync contact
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

  // Stage is validated against pipelineStagesTable (user-configurable), not a hardcoded list

  try {
    // Fetch current lead to diff changes
    const existing = await db.query.leadsTable.findFirst({ where: eq(leadsTable.id, id) });
    if (!existing) { res.status(404).json({ error: "Lead not found" }); return; }

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    const changed: { field: string; oldVal: string; newVal: string }[] = [];

    const track = (field: string, oldVal: unknown, newVal: unknown) => {
      const o = String(oldVal ?? "");
      const n = String(newVal ?? "");
      if (o !== n) {
        updates[field] = newVal;
        changed.push({ field, oldVal: o, newVal: n });
      }
    };

    if (name            !== undefined) track("name",            existing.name,            name);
    if (email           !== undefined) track("email",           existing.email,           email);
    if (phone           !== undefined) track("phone",           existing.phone,           phone);
    if (company         !== undefined) track("company",         existing.company,         company);
    if (notes           !== undefined) track("notes",           existing.notes,           notes);
    if (stage           !== undefined) track("stage",           existing.stage,           stage);
    if (opportunityName !== undefined) track("opportunityName", existing.opportunityName, opportunityName);
    if (value           !== undefined) track("value",           existing.value,           value);
    if (status          !== undefined) track("status",          existing.status,          status);
    if (service         !== undefined) track("service",         existing.service,         service);
    if (budget          !== undefined) track("budget",          existing.budget,          budget);
    if (timeframe       !== undefined) track("timeframe",       existing.timeframe,       timeframe);
    if (tags            !== undefined) track("tags",            existing.tags,            tags);
    if (customFields    !== undefined) track("customFields",    existing.customFields,    customFields);

    if (Object.keys(updates).length > 1) { // >1 because updatedAt is always set
      await db.update(leadsTable).set(updates).where(eq(leadsTable.id, id));
    }

    // Log each changed field as an activity
    const actor = req.authedUser ?? null;
    for (const { field, oldVal, newVal } of changed) {
      const event = field === "stage" ? "stage_changed"
                  : field === "notes" ? "note_added"
                  : "field_updated";
      await logActivity(id, event, actor, field, oldVal, newVal);
    }

    const lead = await db.query.leadsTable.findFirst({ where: eq(leadsTable.id, id) });
    if (lead) await upsertContactFromLead(lead).catch(() => {}); // sync contact + mark isClient if WON
    res.json({ lead });
  } catch (err) {
    req.log.error({ err }, "update lead error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Global activity feed ── */
router.get("/activities", async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 20, 50);
  try {
    const activities = await db
      .select({
        id:        leadActivitiesTable.id,
        leadId:    leadActivitiesTable.leadId,
        leadName:  leadsTable.name,
        event:     leadActivitiesTable.event,
        field:     leadActivitiesTable.field,
        oldValue:  leadActivitiesTable.oldValue,
        newValue:  leadActivitiesTable.newValue,
        actorId:   leadActivitiesTable.actorId,
        actorName: leadActivitiesTable.actorName,
        createdAt: leadActivitiesTable.createdAt,
      })
      .from(leadActivitiesTable)
      .leftJoin(leadsTable, eq(leadActivitiesTable.leadId, leadsTable.id))
      .orderBy(desc(leadActivitiesTable.createdAt))
      .limit(limit);
    res.json({ activities });
  } catch (err) {
    req.log.error({ err }, "global activities error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Activity log ── */
router.get("/:id/activities", async (req, res) => {
  const { id } = req.params;
  try {
    const activities = await db.select().from(leadActivitiesTable)
      .where(eq(leadActivitiesTable.leadId, id))
      .orderBy(desc(leadActivitiesTable.createdAt));
    res.json({ activities });
  } catch (err) {
    req.log.error({ err }, "lead activities error");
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
