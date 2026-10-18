import { Router, type Request, type Response, type NextFunction } from "express";
import { randomUUID } from "node:crypto";
import { and, eq, desc } from "drizzle-orm";
import { db, callGuidesTable, callSessionsTable, leadsTable, leadActivitiesTable } from "@workspace/db";
import { requireAuth, requireAdmin, requirePermission } from "../middleware/auth";
import { ensureCallStore } from "../lib/call-guide-store";
import { guideInput, guideUpdate, callStart, sessionUpdate, progressError, type GuideInput } from "../lib/call-guide-validation";
import contactCallsRouter from "./contact-calls";

const router = Router();
const guards = [requireAuth, requireAdmin, requirePermission("leads")];
router.use(contactCallsRouter);
const canUse = (req: Request, res: Response, next: NextFunction) => {
  const p = req.authedUser!.permissions;
  if (!p.length || p.includes("leads") || p.includes("contacts")) { next(); return; }
  res.status(403).json({ error: "Necesitas acceso a oportunidades o contactos para usar las guías." });
};
const manage = (req: Request, res: Response, next: NextFunction) => {
  // Same owner definition as the existing team-management screen.
  if (req.authedUser?.permissions.length === 0) { next(); return; }
  res.status(403).json({ error: "Solo el propietario puede modificar las guías y sus precios." });
};
const storage = async (req: Request, res: Response, next: NextFunction) => {
  try { await ensureCallStore(); next(); }
  catch (err) { req.log.error({ err }, "call guide storage unavailable"); res.status(503).json({ error: "No se pudo preparar el almacenamiento de llamadas. Intenta nuevamente." }); }
};
const guideDto = (g: typeof callGuidesTable.$inferSelect) => ({
  ...g, createdAt: g.createdAt.toISOString(), updatedAt: g.updatedAt.toISOString(),
});
const conflict = (res: Response) => res.status(409).json({ error: "Otro usuario guardó cambios. Conserva tus notas y vuelve a cargar la versión actual antes de continuar." });

router.get("/call-guides", requireAuth, requireAdmin, canUse, storage, async (req, res) => {
  try {
    const canManage = req.authedUser!.permissions.length === 0;
    const guides = await db.select().from(callGuidesTable)
      .where(canManage ? undefined : eq(callGuidesTable.archived, false))
      .orderBy(desc(callGuidesTable.updatedAt));
    const permissions = req.authedUser!.permissions;
    res.json({ guides: guides.map(guideDto), canManage,
      canCallLeads: canManage || permissions.includes("leads"),
      canCallContacts: canManage || permissions.includes("contacts") });
  } catch (err) { req.log.error({ err }, "list call guides"); res.status(500).json({ error: "No se pudieron cargar las guías." }); }
});

router.post("/call-guides", ...guards, manage, storage, async (req, res) => {
  const parsed = guideInput.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.issues[0].message }); return; }
  try {
    const [guide] = await db.insert(callGuidesTable).values({ id: randomUUID(), ...parsed.data }).returning();
    res.status(201).json(guideDto(guide));
  } catch (err) { req.log.error({ err }, "create call guide"); res.status(500).json({ error: "No se pudo crear la guía." }); }
});

router.put("/call-guides/:id", ...guards, manage, storage, async (req, res) => {
  const parsed = guideUpdate.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.issues[0].message }); return; }
  const { revision, ...input } = parsed.data;
  try {
    const [guide] = await db.update(callGuidesTable).set({ ...input, revision: revision + 1, updatedAt: new Date() })
      .where(and(eq(callGuidesTable.id, req.params.id as string), eq(callGuidesTable.revision, revision))).returning();
    if (!guide) { conflict(res); return; }
    res.json(guideDto(guide));
  } catch (err) { req.log.error({ err }, "update call guide"); res.status(500).json({ error: "No se pudo guardar la guía." }); }
});

router.get("/leads/:leadId/calls", ...guards, storage, async (req, res) => {
  try {
    const [lead] = await db.select({ id: leadsTable.id }).from(leadsTable).where(eq(leadsTable.id, req.params.leadId as string));
    if (!lead) { res.status(404).json({ error: "Lead no encontrado." }); return; }
    const calls = await db.select().from(callSessionsTable).where(eq(callSessionsTable.leadId, lead.id)).orderBy(desc(callSessionsTable.createdAt));
    res.json(calls);
  } catch (err) { req.log.error({ err }, "list lead calls"); res.status(500).json({ error: "No se pudieron cargar las llamadas." }); }
});

router.post("/leads/:leadId/calls", ...guards, storage, async (req, res) => {
  const parsed = callStart.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Selecciona una guía válida." }); return; }
  try {
    const [lead] = await db.select({ id: leadsTable.id }).from(leadsTable).where(eq(leadsTable.id, req.params.leadId as string));
    if (!lead) { res.status(404).json({ error: "Lead no encontrado." }); return; }
    const [row] = await db.select().from(callGuidesTable).where(and(eq(callGuidesTable.id, parsed.data.guideId), eq(callGuidesTable.archived, false)));
    if (!row) { res.status(404).json({ error: "La guía no existe o está archivada." }); return; }
    const guide = guideDto(row);
    const content = guideInput.parse({ title: row.title, service: row.service, description: row.description, steps: row.steps, priceOptions: row.priceOptions, archived: row.archived });
    const session = await db.transaction(async tx => {
      const [call] = await tx.insert(callSessionsTable).values({
        id: randomUUID(), leadId: lead.id, guideId: guide.id, snapshot: guide,
        data: { answers: {}, stepNotes: {}, selectedPriceIds: [], completedStepIds: [], currentStepId: content.steps[0].id, notes: "", outcome: "pending", nextFollowUp: null },
        actorId: req.authedUser!.id, actorName: req.authedUser!.name,
      }).returning();
      await tx.insert(leadActivitiesTable).values({ id: randomUUID(), leadId: lead.id, event: "Call started", field: "Call guide", newValue: guide.title, actorId: req.authedUser!.id, actorName: req.authedUser!.name });
      return call;
    });
    res.status(201).json(session);
  } catch (err) { req.log.error({ err }, "start lead call"); res.status(500).json({ error: "No se pudo iniciar la guía de llamada." }); }
});

router.put("/leads/:leadId/calls/:id", ...guards, storage, async (req, res) => {
  const parsed = sessionUpdate.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.issues[0].message }); return; }
  const { data, status, revision } = parsed.data;
  try {
    const [old] = await db.select().from(callSessionsTable)
      .where(and(eq(callSessionsTable.id, req.params.id as string), eq(callSessionsTable.leadId, req.params.leadId as string)));
    if (!old) { res.status(404).json({ error: "Llamada no encontrada." }); return; }
    if (old.revision !== revision || old.status === "COMPLETED") { conflict(res); return; }
    const error = progressError(old.snapshot as GuideInput, data, status);
    if (error) { res.status(400).json({ error }); return; }
    const saved = await db.transaction(async tx => {
      const [call] = await tx.update(callSessionsTable).set({
        data, status, revision: revision + 1, updatedAt: new Date(), actorId: req.authedUser!.id, actorName: req.authedUser!.name,
      }).where(and(eq(callSessionsTable.id, old.id), eq(callSessionsTable.revision, revision), eq(callSessionsTable.status, "DRAFT"))).returning();
      if (!call) return null;
      await tx.insert(leadActivitiesTable).values({
        id: randomUUID(), leadId: old.leadId, event: status === "COMPLETED" ? "Call completed" : "Call progress saved",
        field: "Call guide", newValue: status === "COMPLETED" ? data.outcome : `${data.completedStepIds.length} pasos completados`,
        actorId: req.authedUser!.id, actorName: req.authedUser!.name,
      });
      return call;
    });
    if (!saved) { conflict(res); return; }
    res.json(saved);
  } catch (err) { req.log.error({ err }, "save lead call"); res.status(500).json({ error: "No se pudo guardar la llamada. Conserva tus respuestas e intenta nuevamente." }); }
});

export default router;
