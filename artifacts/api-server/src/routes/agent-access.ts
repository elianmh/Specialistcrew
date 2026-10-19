import { Router, type Request, type Response } from "express";
import { ZodError } from "zod/v4";
import { requireAuth, requireAdmin } from "../middleware/auth";
import { AgentAccessError, getAgentAccess, createAgentCredential, revokeAgentCredential, updateAgentPermissions } from "../lib/agent-access";
import { AssistantError } from "../lib/assistant/security";
import { getAgentProposals, reviewAgentProposal } from "../lib/agent-crm";

export function agentError(error: unknown, req: Request, res: Response) {
  if (error instanceof AgentAccessError || error instanceof AssistantError) {
    if (error.status === 401) res.set("WWW-Authenticate", 'Bearer realm="employee-card"');
    if (error.status === 429) res.set("Retry-After", "60");
    res.status(error.status).json({ error: error.message }); return;
  }
  if (error instanceof ZodError) { res.status(400).json({ error: error.issues[0]?.message ?? "Datos no válidos." }); return; }
  if ((error as { code?: string })?.code === "23505") { res.status(409).json({ error: "Ese enlace o acceso ya existe. Elige otro." }); return; }
  req.log.error("Card agent operation failed");
  res.status(500).json({ error: "No se pudo completar la operación. No se han autorizado cambios en otros perfiles." });
}
const router = Router();
router.use(requireAuth, requireAdmin, (_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
router.get("/", async (req, res) => {
  try { res.json(await getAgentAccess(req.authedUser!)); } catch (e) { agentError(e, req, res); }
});
router.post("/", async (req, res) => {
  try { res.status(201).json(await createAgentCredential(req.authedUser!, req.body)); } catch (e) { agentError(e, req, res); }
});
router.patch("/:id/permissions", async (req, res) => {
  try { res.json(await updateAgentPermissions(req.authedUser!, req.params.id as string, req.body)); } catch (e) { agentError(e, req, res); }
});
router.get("/proposals", async (req, res) => {
  try { res.json(await getAgentProposals(req.authedUser!)); } catch (e) { agentError(e, req, res); }
});
router.post("/proposals/:id/:decision", async (req, res) => {
  try { res.json(await reviewAgentProposal(req.authedUser!, req.params.id as string, req.params.decision)); } catch (e) { agentError(e, req, res); }
});
router.post("/:id/revoke", async (req, res) => {
  try { res.json(await revokeAgentCredential(req.authedUser!, req.params.id as string)); } catch (e) { agentError(e, req, res); }
});
export default router;
