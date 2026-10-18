import { Router, type Request, type Response, type NextFunction } from "express";
import { ZodError, z } from "zod/v4";
import { pool } from "@workspace/db";
import { requireAuth, requireAdmin } from "../middleware/auth";
import { ensureCallStore } from "../lib/call-guide-store";
import { AssistantError, need, type AssistantUser } from "../lib/assistant/security";
import { listContactCalls, startContactCall, saveContactCall } from "../lib/contact-call-service";

const router = Router();
type Handler = (req: Request, res: Response) => Promise<unknown>;
const u = (req: Request) => req.authedUser as AssistantUser;
const route = (fn: Handler) => (req: Request, res: Response, _next: NextFunction) => {
  void (async () => {
    try { await ensureCallStore(); await fn(req, res); }
    catch (error) {
      if (error instanceof AssistantError) { res.status(error.status).json({ error: error.message }); return; }
      if (error instanceof ZodError) { res.status(400).json({ error: error.issues[0]?.message ?? "Datos no válidos." }); return; }
      req.log.error("Contact call request failed");
      res.status(500).json({ error: "No se pudo guardar o cargar la llamada. Conserva tus respuestas e inténtalo nuevamente." });
    }
  })();
};
router.get("/call-targets", requireAuth, requireAdmin, route(async (req, res) => {
  const kind = z.enum(["lead", "contact"]).parse(req.query.kind);
  need(u(req), kind === "lead" ? "leads" : "contacts");
  const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 200) : "";
  const table = kind === "lead" ? "leads" : "contacts";
  const opportunity = kind === "lead" ? "opportunity_name" : "NULL::text AS opportunity_name";
  const rows = (await pool.query(`SELECT id,name,company,phone,email,${opportunity} FROM ${table}
    WHERE ($1='' OR name ILIKE $2 OR company ILIKE $2 OR email ILIKE $2 OR phone ILIKE $2${kind === "lead" ? " OR opportunity_name ILIKE $2" : ""})
    ORDER BY updated_at DESC,id LIMIT 30`, [q, `%${q}%`])).rows;
  res.json(rows.map(r => ({ id: r.id, kind, name: r.name, company: r.company, phone: r.phone, email: r.email, opportunityName: r.opportunity_name })));
}));
router.get("/contacts/:contactId/calls", requireAuth, requireAdmin, route(async (req, res) => {
  res.json(await listContactCalls(u(req), req.params.contactId as string));
}));
router.post("/contacts/:contactId/calls", requireAuth, requireAdmin, route(async (req, res) => {
  res.status(201).json(await startContactCall(u(req), req.params.contactId as string, req.body));
}));
router.put("/contacts/:contactId/calls/:id", requireAuth, requireAdmin, route(async (req, res) => {
  res.json(await saveContactCall(u(req), req.params.contactId as string, req.params.id as string, req.body));
}));
export default router;
