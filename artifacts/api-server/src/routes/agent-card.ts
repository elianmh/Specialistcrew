import express, { Router, type Request, type Response, type NextFunction } from "express";
import { z } from "zod/v4";
import { AgentAccessError, cardPatch, getAgentCard, updateAgentCard, uploadAgentCardImage, withAgentKey } from "../lib/agent-access";
import { agentError } from "./agent-access";

const router = Router();
const token = (req: Request) => req.get("authorization")?.match(/^Bearer (sc_card_[A-Za-z0-9_-]+)$/i)?.[1] ?? "";
router.use((_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
router.get("/openapi.json", (_req, res) => {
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
      description: "An independently revocable key edits only one assigned employee card, never CRM or other profiles. Obtain a key in Mi Tarjeta Digital > API y agentes. Card changes are public. 60 request units/minute per key; image uploads cost 12 units." },
    servers: [{ url: "/api/agent" }], security: [{ EmployeeCardKey: [] }],
    components: { securitySchemes: { EmployeeCardKey: { type: "http", scheme: "bearer" } },
      schemas: { Card: cardSchema, CardUpdate: inputSchema } },
    paths: {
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
