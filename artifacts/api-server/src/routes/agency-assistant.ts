import { Router, type Request, type Response, type NextFunction } from "express";
import { randomUUID } from "node:crypto";
import { pool } from "@workspace/db";
import { ZodError } from "zod/v4";
import { requireAuth, requireAdmin } from "../middleware/auth";
import { ensureAssistantStore } from "../lib/assistant/store";
import { AssistantError, preferencesInput, need, permits, type AssistantUser } from "../lib/assistant/security";
import { capabilities } from "../lib/assistant/resources";
import { conversationDto, getThread, sendMessage } from "../lib/assistant/chat";
import { actionDto, confirmAction } from "../lib/assistant/actions";
import { collectNotifications, getPreferences, notificationDto } from "../lib/assistant/notifications";
import { anchorOpportunity, saveCallNote, opportunityDto } from "../lib/assistant/opportunities";
import { promptForGuide } from "../lib/assistant/starter-guides";

const router = Router();
router.use(requireAuth, requireAdmin);
const user = (req: Request) => req.authedUser as AssistantUser;
type Handler = (req: Request, res: Response) => Promise<unknown>;
function route(fn: Handler) {
  return (req: Request, res: Response, _next: NextFunction) => {
    void (async () => {
      try { await ensureAssistantStore(); await fn(req, res); }
      catch (error) {
        if (error instanceof AssistantError) { res.status(error.status).json({ error: error.message }); return; }
        if (error instanceof ZodError) { res.status(400).json({ error: error.issues[0].message }); return; }
        // Provider errors may contain prompts; never serialize them in application logs.
        req.log.error("Agency assistant request failed; no conversation data logged");
        res.status(500).json({ error: "No se pudo completar la solicitud. Tus datos no se modificaron sin confirmación." });
      }
    })();
  };
}
const prefDto = (r: Record<string, any>) => ({ inApp: r.in_app, email: r.email, events: r.events });

router.get("/", route(async (req, res) => {
  const u = user(req);
  const prefs = await getPreferences(u);
  res.json({
    user: { id: u.id, name: u.name, email: u.email }, capabilities: capabilities(u), preferences: prefDto(prefs),
    aiReady: Boolean(process.env.AI_INTEGRATIONS_OPENAI_BASE_URL && process.env.AI_INTEGRATIONS_OPENAI_API_KEY),
    emailDelivery: process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test" ? "development_queue" : process.env.SMTP_USER && process.env.SMTP_PASS ? "smtp_ready" : "not_configured",
  });
}));
router.get("/conversations", route(async (req, res) => {
  const rows = (await pool.query("SELECT * FROM assistant_conversations WHERE user_id=$1 AND archived=false ORDER BY updated_at DESC", [user(req).id])).rows;
  res.json(rows.map(conversationDto));
}));
router.get("/guides", route(async (req, res) => {
  need(user(req), "call_guides");
  const rows = (await pool.query("SELECT id,title,service,description,steps FROM call_guides WHERE archived=false ORDER BY created_at,id LIMIT 100")).rows;
  res.json(rows.map(g => ({ id: g.id, title: g.title, service: g.service, prompt: promptForGuide(g as any) })));
}));
router.get("/opportunities", route(async (req, res) => {
  need(user(req), "leads");
  const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 200) : "";
  const rows = (await pool.query(
    `SELECT id,name,company,opportunity_name FROM leads
     WHERE ($1='' OR name ILIKE $2 OR company ILIKE $2 OR opportunity_name ILIKE $2 OR email ILIKE $2)
     ORDER BY updated_at DESC,id LIMIT 30`, [q, `%${q}%`])).rows;
  res.json(rows.map(opportunityDto));
}));
router.put("/conversations/:id/opportunity", route(async (req, res) => {
  await anchorOpportunity(user(req), req.params.id as string, req.body);
  res.json(await getThread(user(req), req.params.id as string));
}));
router.post("/conversations/:id/call-notes", route(async (req, res) => {
  res.status(201).json(await saveCallNote(user(req), req.params.id as string, req.body));
}));
router.post("/conversations", route(async (req, res) => {
  const inserted = await pool.query("INSERT INTO assistant_conversations(id,user_id,title) VALUES($1,$2,'Nueva conversación') RETURNING *", [randomUUID(), user(req).id]);
  res.status(201).json(conversationDto(inserted.rows[0]));
}));
router.get("/conversations/:id", route(async (req, res) => {
  res.json(await getThread(user(req), req.params.id as string));
}));
router.delete("/conversations/:id", route(async (req, res) => {
  const row = (await pool.query(
    `UPDATE assistant_conversations SET archived=true,updated_at=now()
     WHERE id=$1 AND user_id=$2 AND archived=false AND (busy_until IS NULL OR busy_until<=now()) RETURNING *`,
    [req.params.id, user(req).id])).rows[0];
  if (!row) throw new AssistantError(409, "La conversación no está disponible o tiene una respuesta en curso.");
  await pool.query("UPDATE assistant_actions SET status='CANCELLED',result='Conversación archivada.' WHERE conversation_id=$1 AND user_id=$2 AND status='PENDING'", [row.id, user(req).id]);
  res.json(conversationDto(row));
}));
router.post("/conversations/:id/messages", route(async (req, res) => {
  res.json(await sendMessage(user(req), req.params.id as string, req.body));
}));
router.post("/actions/:id/confirm", route(async (req, res) => {
  res.json(await confirmAction(user(req), req.params.id as string));
}));
router.post("/actions/:id/cancel", route(async (req, res) => {
  const u = user(req);
  const action = (await pool.query("SELECT * FROM assistant_actions WHERE id=$1 AND user_id=$2", [req.params.id, u.id])).rows[0];
  if (!action) throw new AssistantError(404, "Acción no encontrada.");
  need(u, action.permission);
  const row = (await pool.query(
    "UPDATE assistant_actions SET status='CANCELLED',result='Cancelada sin aplicar cambios.' WHERE id=$1 AND user_id=$2 AND status='PENDING' RETURNING *", [req.params.id, u.id])).rows[0];
  if (!row) throw new AssistantError(409, "La acción ya no está pendiente.");
  res.json(actionDto(row));
}));
router.get("/notifications", route(async (req, res) => {
  const u = user(req);
  await collectNotifications(u);
  const permissions = ["self", "public", ...u.permissions];
  const clause = u.permissions.length ? " AND permission=ANY($2::text[])" : "";
  const params = u.permissions.length ? [u.id, permissions] : [u.id];
  const rows = (await pool.query(`SELECT * FROM assistant_notifications WHERE user_id=$1${clause} ORDER BY created_at DESC LIMIT 100`, params)).rows;
  const count = (await pool.query(`SELECT count(*)::int AS count FROM assistant_notifications WHERE user_id=$1 AND read_at IS NULL${clause}`, params)).rows[0].count;
  res.json({ notifications: rows.map(notificationDto), unreadCount: count });
}));
router.post("/notifications/:id/read", route(async (req, res) => {
  const u = user(req);
  const row = (await pool.query("SELECT * FROM assistant_notifications WHERE id=$1 AND user_id=$2", [req.params.id, u.id])).rows[0];
  if (!row) throw new AssistantError(404, "Notificación no encontrada.");
  need(u, row.permission);
  const saved = (await pool.query("UPDATE assistant_notifications SET read_at=coalesce(read_at,now()) WHERE id=$1 AND user_id=$2 RETURNING *", [row.id, u.id])).rows[0];
  res.json(notificationDto(saved));
}));
router.put("/preferences", route(async (req, res) => {
  const prefs = preferencesInput.parse(req.body);
  const u = user(req);
  await getPreferences(u);
  await pool.query("UPDATE assistant_preferences SET in_app=$1,email=$2,events=$3 WHERE user_id=$4", [prefs.inApp, prefs.email, JSON.stringify([...new Set(prefs.events)]), u.id]);
  if (!prefs.email) await pool.query("UPDATE assistant_notifications SET email_status='SKIPPED' WHERE user_id=$1 AND email_status='PENDING'", [u.id]);
  res.json(prefs);
}));
export default router;
