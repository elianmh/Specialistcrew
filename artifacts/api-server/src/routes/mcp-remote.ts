/**
 * Remote MCP HTTP endpoint for Claude.ai web connector.
 *
 * Auth: OAuth 2.0 Bearer token (token == MCP_API_KEY).
 * Claude.ai discovers auth via /.well-known/oauth-authorization-server,
 * then goes through /api/mcp-oauth/authorize + /api/mcp-oauth/token.
 *
 * Connect URL for Claude.ai:  https://<domain>/api/mcp-remote
 */

import { Router, type Request, type Response } from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { db, portfolioTable, metaAdsResultsTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { randomUUID } from "crypto";
import { z } from "zod";
import { CreateClientFormBody } from "@workspace/api-zod";
import { listClientForms, getClientForm, saveClientForm, archiveClientForm, deleteClientForm, issueClientInvitation, externalInvitationActor, formSiteOrigin } from "../lib/client-forms";

const router = Router();

/* ── Bearer token auth ──────────────────────────────────────────────── */

function extractBearer(req: Request): string | null {
  const auth = req.headers["authorization"];
  if (!auth || !auth.startsWith("Bearer ")) return null;
  return auth.slice(7).trim();
}

function sendUnauthorized(req: Request, res: Response) {
  const base = `${req.protocol}://${req.get("host")}`;
  res.setHeader(
    "WWW-Authenticate",
    `Bearer realm="SC Admin", ` +
    `authorization_uri="${base}/api/mcp-oauth/authorize", ` +
    `token_uri="${base}/api/mcp-oauth/token"`
  );
  res.status(401).json({ error: "unauthorized", message: "Bearer token required" });
}

/* ── MCP server factory ─────────────────────────────────────────────── */

function createMcpServer(siteOrigin: string) {
  const server = new McpServer({
    name: "specialist-crew",
    version: "1.0.0",
  });

  /* ── Meta Ads tools ─────────────────────────────────────────────── */

  server.tool("list_meta_ads", "List all Meta Ads results rows", {}, async () => {
    const rows = await db
      .select()
      .from(metaAdsResultsTable)
      .orderBy(asc(metaAdsResultsTable.sortOrder), asc(metaAdsResultsTable.createdAt));
    return { content: [{ type: "text", text: JSON.stringify(rows, null, 2) }] };
  });

  server.tool(
    "create_meta_ads_row",
    "Add a new Meta Ads results row",
    {
      sector:      z.string().describe("Industry label, e.g. 'HVAC'"),
      reach:       z.string().optional().describe("e.g. '142,300'"),
      impressions: z.string().optional().describe("e.g. '312,800'"),
      clicks:      z.string().optional().describe("e.g. '4,210'"),
      ctr:         z.string().optional().describe("e.g. '2.1%'"),
      conversions: z.string().optional().describe("Key result, e.g. '87 leads'"),
      spend:       z.string().optional().describe("e.g. '$3,200'"),
      sortOrder:   z.number().optional().describe("Display order, lower = first"),
    },
    async (args) => {
      const id = randomUUID();
      await db.insert(metaAdsResultsTable).values({
        id,
        sector:      args.sector,
        reach:       args.reach       ?? "",
        impressions: args.impressions ?? "",
        clicks:      args.clicks      ?? "",
        ctr:         args.ctr         ?? "",
        conversions: args.conversions ?? "",
        spend:       args.spend       ?? "",
        imageUrl:    "",
        sortOrder:   args.sortOrder   ?? 0,
      });
      return { content: [{ type: "text", text: `Created row with id: ${id}` }] };
    }
  );

  server.tool(
    "update_meta_ads_row",
    "Update fields on an existing Meta Ads row by ID",
    {
      id:          z.string().describe("Row UUID from list_meta_ads"),
      sector:      z.string().optional(),
      reach:       z.string().optional(),
      impressions: z.string().optional(),
      clicks:      z.string().optional(),
      ctr:         z.string().optional(),
      conversions: z.string().optional(),
      spend:       z.string().optional(),
      sortOrder:   z.number().optional(),
    },
    async (args) => {
      const { id, ...fields } = args;
      const patch: Record<string, unknown> = {};
      if (fields.sector      !== undefined) patch["sector"]      = fields.sector;
      if (fields.reach       !== undefined) patch["reach"]       = fields.reach;
      if (fields.impressions !== undefined) patch["impressions"] = fields.impressions;
      if (fields.clicks      !== undefined) patch["clicks"]      = fields.clicks;
      if (fields.ctr         !== undefined) patch["ctr"]         = fields.ctr;
      if (fields.conversions !== undefined) patch["conversions"] = fields.conversions;
      if (fields.spend       !== undefined) patch["spend"]       = fields.spend;
      if (fields.sortOrder   !== undefined) patch["sortOrder"]   = fields.sortOrder;
      await db.update(metaAdsResultsTable).set(patch).where(eq(metaAdsResultsTable.id, id));
      return { content: [{ type: "text", text: `Updated row ${id}` }] };
    }
  );

  server.tool(
    "delete_meta_ads_row",
    "Permanently delete a Meta Ads row by ID",
    { id: z.string().describe("Row UUID from list_meta_ads") },
    async ({ id }) => {
      await db.delete(metaAdsResultsTable).where(eq(metaAdsResultsTable.id, id));
      return { content: [{ type: "text", text: `Deleted row ${id}` }] };
    }
  );

  /* ── Portfolio tools ────────────────────────────────────────────── */

  server.tool("list_portfolio", "List all portfolio projects including drafts", {}, async () => {
    const items = await db
      .select()
      .from(portfolioTable)
      .orderBy(asc(portfolioTable.sortOrder), asc(portfolioTable.createdAt));
    return { content: [{ type: "text", text: JSON.stringify(items, null, 2) }] };
  });

  server.tool(
    "create_portfolio_draft",
    "Create a new portfolio project as a draft (not visible on site)",
    {
      title:       z.string().describe("Project name"),
      description: z.string().optional(),
      url:         z.string().optional().describe("Link to live project"),
      imageUrl:    z.string().optional().describe("Cover image URL"),
      category:    z.string().optional().describe("e.g. 'Meta Ads', 'Web Design'"),
      tags:        z.string().optional().describe("Comma-separated, e.g. 'ecommerce,shopify'"),
      featured:    z.boolean().optional(),
      sortOrder:   z.number().optional(),
    },
    async (args) => {
      const id = randomUUID();
      await db.insert(portfolioTable).values({
        id,
        title:       args.title,
        description: args.description ?? "",
        url:         args.url         ?? "",
        imageUrl:    args.imageUrl    ?? "",
        category:    args.category    ?? "",
        tags:        args.tags        ?? "",
        featured:    !!args.featured,
        active:      false,
        status:      "draft",
        sortOrder:   String(args.sortOrder ?? 0),
      });
      return { content: [{ type: "text", text: `Draft created with id: ${id}` }] };
    }
  );

  server.tool(
    "update_portfolio_project",
    "Edit content fields on a portfolio project by ID",
    {
      id:          z.string().describe("Project UUID from list_portfolio"),
      title:       z.string().optional(),
      description: z.string().optional(),
      url:         z.string().optional(),
      imageUrl:    z.string().optional(),
      category:    z.string().optional(),
      tags:        z.string().optional(),
      featured:    z.boolean().optional(),
      sortOrder:   z.number().optional(),
    },
    async (args) => {
      const { id, ...fields } = args;
      const patch: Record<string, unknown> = {};
      if (fields.title       !== undefined) patch["title"]       = fields.title;
      if (fields.description !== undefined) patch["description"] = fields.description;
      if (fields.url         !== undefined) patch["url"]         = fields.url;
      if (fields.imageUrl    !== undefined) patch["imageUrl"]    = fields.imageUrl;
      if (fields.category    !== undefined) patch["category"]    = fields.category;
      if (fields.tags        !== undefined) patch["tags"]        = fields.tags;
      if (fields.featured    !== undefined) patch["featured"]    = !!fields.featured;
      if (fields.sortOrder   !== undefined) patch["sortOrder"]   = String(fields.sortOrder);
      await db.update(portfolioTable).set(patch).where(eq(portfolioTable.id, id));
      return { content: [{ type: "text", text: `Updated project ${id}` }] };
    }
  );

  server.tool(
    "publish_portfolio_project",
    "Publish a draft project — makes it live on the public website",
    { id: z.string().describe("Project UUID from list_portfolio") },
    async ({ id }) => {
      await db.update(portfolioTable)
        .set({ status: "published", active: true })
        .where(eq(portfolioTable.id, id));
      return { content: [{ type: "text", text: `Published project ${id} — now live on site` }] };
    }
  );

  server.tool(
    "unpublish_portfolio_project",
    "Move a published project back to draft (hides from site)",
    { id: z.string().describe("Project UUID from list_portfolio") },
    async ({ id }) => {
      await db.update(portfolioTable)
        .set({ status: "draft", active: false })
        .where(eq(portfolioTable.id, id));
      return { content: [{ type: "text", text: `Unpublished project ${id} — now a draft` }] };
    }
  );

  server.tool(
    "delete_portfolio_project",
    "Permanently delete a portfolio project",
    { id: z.string().describe("Project UUID from list_portfolio") },
    async ({ id }) => {
      await db.delete(portfolioTable).where(eq(portfolioTable.id, id));
      return { content: [{ type: "text", text: `Deleted project ${id}` }] };
    }
  );

  const formTool = async (action: () => Promise<unknown>) => {
    try { return { content: [{ type: "text" as const, text: JSON.stringify(await action(), null, 2) }] }; }
    catch (error) { return { isError: true, content: [{ type: "text" as const, text: error instanceof Error ? error.message : "No se pudo completar la acción." }] }; }
  };
  server.tool("list_client_forms", "List reusable templates: intake, questionnaire, or estimate with optional questions. Preview links are admin-only; client links bind to their first verified account.", {}, () => formTool(listClientForms));
  server.tool("get_client_form", "Get a saved form and its admin-only previewUrl.", { id: z.string() },
    ({ id }) => formTool(() => getClientForm(id, siteOrigin)));
  server.tool("create_client_form", "Create a personalized form BEFORE sending invitations. Returns form id and admin-only previewUrl; give that link to the owner for review. Does not send email.", { definition: CreateClientFormBody },
    ({ definition }) => formTool(() => saveClientForm(definition, siteOrigin, null)));
  server.tool("update_client_form", "Edit a reusable form for FUTURE invitations. Existing invitation/profile snapshots remain unchanged.", { id: z.string(), definition: CreateClientFormBody },
    ({ id, definition }) => formTool(() => saveClientForm(definition, siteOrigin, null, id)));
  server.tool("archive_client_form", "Archive a form; existing invitations and company profiles are preserved.", { id: z.string() },
    ({ id }) => formTool(async () => { await archiveClientForm(id); return { archived: true, id }; }));
  server.tool("delete_client_form", "Permanently delete a reusable template by its exact id from list_client_forms. Confirm the owner's intention first. Existing invitation and submitted profile snapshots are preserved; they are NOT deleted.", { id: z.string() },
    ({ id }) => formTool(async () => { await deleteClientForm(id); return { deleted: true, id }; }));
  server.tool("create_client_invitation", "Create a client link (14 days) for an estimate, questionnaire, or intake template. Omit email to bind to the FIRST verified account that opens it; other accounts are denied. Returns url for the owner to share. Does NOT email the invitation. Submission later emails owner and prospect.", {
    email: z.string().email().optional(), companyName: z.string().min(1).max(200), formId: z.string().optional(),
  }, input => formTool(async () => issueClientInvitation(input, await externalInvitationActor(), siteOrigin)));
  return server;
}

/* ── Route handler ──────────────────────────────────────────────────── */

router.all("/", async (req: Request, res: Response) => {
  const token = extractBearer(req);
  const expected = process.env["MCP_API_KEY"];

  if (!expected) {
    res.status(503).json({ error: "MCP_API_KEY not configured on server" });
    return;
  }

  if (!token || token !== expected) {
    sendUnauthorized(req, res);
    return;
  }

  const server = createMcpServer(formSiteOrigin(req));
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // stateless mode
  });

  res.on("close", () => {
    transport.close();
    server.close();
  });

  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

export default router;
