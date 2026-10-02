import { Router, type Request, type Response, type RequestHandler } from "express";
import { OnboardingError } from "../lib/client-invitations";
import { listClientForms, getClientForm, saveClientForm, archiveClientForm, deleteClientForm, formSiteOrigin } from "../lib/client-forms";

export function formHandler(action: (req: Request, res: Response) => Promise<void>): RequestHandler {
  return async (req, res) => {
    try { await action(req, res); }
    catch (error) {
      if (error instanceof OnboardingError) { res.status(error.status).json({ error: error.message }); return; }
      req.log.error({ err: error }, "Client form request failed");
      res.status(500).json({ error: "No pudimos completar esta acción. Inténtalo de nuevo." });
    }
  };
}

// Authentication/permissions are supplied by the mounting router.
export function createClientFormsRouter(external = false) {
  const router = Router();
  router.use((_req, res, next) => { res.setHeader("Cache-Control", "no-store"); next(); });
  router.get("/", formHandler(async (_req, res) => { res.json(await listClientForms()); }));
  router.post("/", formHandler(async (req, res) => {
    res.status(201).json(await saveClientForm(req.body, formSiteOrigin(req), external ? null : req.authedUser!.id));
  }));
  router.get("/:id", formHandler(async (req, res) => { res.json(await getClientForm(String(req.params.id), formSiteOrigin(req))); }));
  router.put("/:id", formHandler(async (req, res) => {
    res.json(await saveClientForm(req.body, formSiteOrigin(req), external ? null : req.authedUser!.id, String(req.params.id)));
  }));
  router.delete("/:id", formHandler(async (req, res) => { await archiveClientForm(String(req.params.id)); res.sendStatus(204); }));
  router.delete("/:id/permanent", formHandler(async (req, res) => { await deleteClientForm(String(req.params.id)); res.sendStatus(204); }));
  return router;
}