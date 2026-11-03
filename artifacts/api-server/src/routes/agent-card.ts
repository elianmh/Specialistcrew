import express, { Router, type Request, type Response, type NextFunction } from "express";
import { z } from "zod/v4";
import { AgentAccessError, cardPatch, getAgentCard, updateAgentCard, uploadAgentCardImage, withAgentKey } from "../lib/agent-access";
import { agentError } from "./agent-access";
import { searchAgentCrm, proposeAgentCrm, getAgentCrmProposal, crmOpenApi } from "../lib/agent-crm";

const router = Router();
const token = (req: Request) => req.get("authorization")?.match(/^Bearer (sc_card_[A-Za-z0-9_-]+)$/i)?.[1] ?? "";
router.use((_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
router.get("/openapi.json", (_req, res) => {
  const crm = crmOpenApi();
  const inputSchema = { ...z.toJSONSchema(cardPatch, { io: "input" }), minProperties: 1 };
  const cardSchema = { ...inputSchema,
    required: ["id", "name", "title", "company", "tagline", "slug", "tags", "links", "profileImage", "bannerImage", "updatedAt"],
    properties: { ...inputSchema.properties, id: { type: "string" }, profileImage: { type: ["string", "null"] },
      bannerImage: { type: ["string", "null"] }, updatedAt: { type: "string", format: "date-time" } } };
  const responses = { "200": { description: "Only the bound employee card.", content: { "application/json": { schema: { $ref: "#/components/schemas/Card" } } } },
    "400": { description: "Invalid fields or image." }, "401": { description: "Invalid, expired, revoked or blocked credential." },
    "403": { description: "Required scope missing." }, "409": { description: "Public link already in use." }, "429": { description: "Rate limited, retry after 60 seconds." } };
  res.json({
    openapi: "3.1.0", info: { title: "Specialist Crew — Employee Card Agent API", version: "1.0.0",
      description: "Default access is limited to the assigned card and optional CRM read/propose grants. Limited CRM changes require owner approval. The owner may explicitly enable supremeAdmin: that key executes administrative API operations under /api/agent/control without per-change approval. Use /control/identity and /control/openapi.yaml with the Bearer key. Keys cannot manage their own access lifecycle. No code execution, SQL or server secrets. 60 request units/minute per key." },
    servers: [{ url: "/api/agent" }], security: [{ EmployeeCardKey: [] }],
    components: { securitySchemes: { EmployeeCardKey: { type: "http", scheme: "bearer" } },
      schemas: { Card: cardSchema, CardUpdate: inputSchema, CrmAction: crm.actionSchema } },
    "x-crm-sections": crm.sections,
    "x-supreme-admin": { baseUrl: "/api/agent/control", identity: "/api/agent/control/identity", contract: "/api/agent/control/openapi.yaml", approvalRequired: false, ownerOptInRequired: true, excluded: ["API key lifecycle", "authentication sessions", "server secrets", "code execution"] },
    paths: {
      "/crm/records": { get: {
        operationId: "searchPermittedCrmRecords", summary: "Read a permitted resource. Requires an explicit per-section read permission.",
        parameters: [
          { name: "resource", in: "query", required: true, schema: { type: "string", enum: crm.sections.flatMap(s => s.resources) } },
          { name: "query", in: "query", schema: { type: "string", maxLength: 500 } },
          { name: "id", in: "query", schema: { type: "string", maxLength: 128 } },
          { name: "offset", in: "query", schema: { type: "integer", minimum: 0, maximum: 10000 } },
        ], responses: { "200": { description: "Bounded permitted data." }, "401": responses["401"], "403": responses["403"] },
      } },
      "/crm/proposals": { post: {
        operationId: "proposeCrmChange", summary: "Propose a change; never executes it.",
        description: "Explicit per-section propose permission required. Owner reviews before/after values in API y agentes. Proposals expire in 15 minutes. No external bearer endpoint can confirm changes.",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CrmAction" } } } },
        responses: { "201": { description: "Pending proposal, not an applied change." }, "400": responses["400"], "401": responses["401"], "403": responses["403"] },
      } },
      "/crm/proposals/{id}": { get: {
        operationId: "readMyCrmProposal", summary: "Read status of a proposal made with this key only.",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Proposal status and preview." }, "401": responses["401"], "403": responses["403"], "404": { description: "Not found." } },
      } },
      "/card": {
        get: { operationId: "readMyAssignedCard", summary: "Read only the card assigned to this key (card:read).", responses },
        patch: { operationId: "updateMyAssignedCard", summary: "Edit the bound card (card:write); omitted fields remain unchanged.",
          description: "No userId, cardId, role or permissions are accepted. Photos must be uploaded separately. Link values: phone/WhatsApp numbers, email addresses, Instagram/TikTok handles, website URLs. /em/me is reserved.",
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CardUpdate" } } } }, responses },
      },
      "/card/image/{kind}": { post: { operationId: "uploadMyCardImage", summary: "Upload and attach a photo/banner (card:upload + card:write).",
        description: "Raw image bytes, NOT JSON, multipart, base64 or a URL. Maximum 5 MB. JPEG, PNG or WebP only; SVG/HTML rejected.",
        parameters: [{ name: "kind", in: "path", required: true, schema: { type: "string", enum: ["profile", "banner"] } }],
        requestBody: { required: true, content: Object.fromEntries(["image/jpeg", "image/png", "image/webp"].map(m => [m, { schema: { type: "string", format: "binary" } }])) }, responses } },
    },
  });
});
router.get("/crm/records", async (req, res) => {
  try {
    const raw = { ...req.query, ...(req.query.offset !== undefined ? { offset: Number(req.query.offset) } : {}) };
    res.json(await searchAgentCrm(token(req), raw));
  } catch (e) { agentError(e, req, res); }
});
router.post("/crm/proposals", async (req, res) => {
  try { res.status(201).json(await proposeAgentCrm(token(req), req.body)); } catch (e) { agentError(e, req, res); }
});
router.get("/crm/proposals/:id", async (req, res) => {
  try { res.json(await getAgentCrmProposal(token(req), req.params.id as string)); } catch (e) { agentError(e, req, res); }
});
router.get("/card", async (req, res) => {
  try { res.json(await getAgentCard(token(req))); } catch (e) { agentError(e, req, res); }
});
router.patch("/card", async (req, res) => {
  try { res.json(await updateAgentCard(token(req), req.body)); } catch (e) { agentError(e, req, res); }
});
router.post("/card/image/:kind", async (req, res, next) => {
  try {
    await withAgentKey(token(req), "card:upload", async () => undefined);
    next();
  } catch (e) { agentError(e, req, res); }
}, express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "5mb" }), async (req, res) => {
  try {
    if (!Buffer.isBuffer(req.body)) throw new AgentAccessError(415, "Envía bytes de imagen con Content-Type image/jpeg, image/png o image/webp.");
    res.json(await uploadAgentCardImage(token(req), req.params.kind as string, req.body, req.get("content-type")?.split(";")[0] ?? ""));
  } catch (e) { agentError(e, req, res); }
});
router.use((err: any, req: Request, res: Response, _next: NextFunction) => {
  if (err?.type === "entity.too.large") { res.status(413).json({ error: "La imagen supera 5 MB." }); return; }
  agentError(err, req, res);
});
export default router;
