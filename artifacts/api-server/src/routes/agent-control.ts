import { Router, type Router as ExpressRouter } from "express";
import { withAgentKey } from "../lib/agent-access";
import { agentError } from "./agent-access";
import contract from "../../../../lib/api-spec/openapi.yaml";

/** Reuse the application's validated administration routes, not arbitrary code or SQL. */
export function createAgentControlRouter(api: ExpressRouter) {
  const router = Router();
  router.use(async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    try {
      const token = req.get("authorization")?.match(/^Bearer (sc_card_[A-Za-z0-9_-]+)$/i)?.[1] ?? "";
      const identity = await withAgentKey(token, "admin:full", async (c, key) => {
        await c.query(`INSERT INTO agent_card_events(id,credential_id,target_user_id,credential_label,action,fields)
          VALUES(gen_random_uuid()::text,$1,$2,$3,'admin.direct.request',$4)`,
        [key.id, key.target_user_id, key.label, JSON.stringify([req.method, req.path])]);
        return { user: key.supremeOwner, credentialId: key.id };
      });
      req.authedUser = identity.user;
      req.supremeAgent = { credentialId: identity.credentialId, ownerId: identity.user.id };
      next();
    } catch (error) { agentError(error, req, res); }
  });
  router.get("/identity", (req, res) => {
    res.json({ mode: "supreme_admin", credentialId: req.supremeAgent!.credentialId, ownerId: req.authedUser!.id, approvalRequired: false });
  });
  router.get("/openapi.yaml", (_req, res) => {
    res.type("application/yaml").send(
      contract.replace("  - url: /api\n", "  - url: /api/agent/control\n")
        .replace("description: API specification", "description: Supreme administration API. Requires an explicitly enabled owner-delegated key. Writes execute immediately. API key lifecycle and authentication sessions are excluded.")
      + "\nsecurity:\n  - AgentCardBearer: []\n",
    );
  });
  router.use((req, res, next) => {
    let path: string;
    try { path = decodeURIComponent(req.path); } catch { res.status(400).json({ error: "Ruta no válida." }); return; }
    if (path.includes("\\") || path.split("/").includes("..") || !/^\/(admin|portfolio|faq|card|client-onboarding|objects|storage)(\/|$)/.test(path)) {
      res.status(403).json({ error: "Esta ruta no es una función administrativa de la aplicación." }); return;
    }
    // Access lifecycle stays in the signed-in owner's panel, even for supreme agents.
    if (/^\/admin\/agent-access(?:\/|$)/i.test(path)) {
      res.status(403).json({ error: "Las claves y sus permisos solo se administran desde la sesión del propietario." }); return;
    }
    next();
  });
  router.use(api);
  return router;
}
