#!/usr/bin/env node
/**
 * Specialist Crew MCP Server
 *
 * Connects Claude Desktop to the Specialist Crew admin API so Claude can:
 *   • View / create / update / delete Meta Ads results rows
 *   • Create portfolio projects as drafts, then publish them
 *
 * Setup in Claude Desktop (~/.claude/claude_desktop_config.json):
 *
 *   {
 *     "mcpServers": {
 *       "specialist-crew": {
 *         "command": "node",
 *         "args": ["/absolute/path/to/packages/mcp-server/dist/index.js"],
 *         "env": {
 *           "API_URL":     "https://<your-deployed-domain>",
 *           "MCP_API_KEY": "<same value as MCP_API_KEY secret on the server>"
 *         }
 *       }
 *     }
 *   }
 *
 * For local dev replace API_URL with your Replit dev URL.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const clientFormDefinition = z.object({
  title: z.string().min(1).max(200), description: z.string().max(2000), submitLabel: z.string().min(1).max(100),
  coreFields: z.array(z.object({
    key: z.enum(["companyName", "contactName", "phone", "industry", "website", "socialLinks", "currentNetworks", "targetNetworks", "videoProduction", "advertisingPlatforms", "services", "goals"]),
    label: z.string().min(1).max(150), enabled: z.boolean(), required: z.boolean(),
  })).min(2).max(12),
  customFields: z.array(z.object({
    id: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/), label: z.string().min(1).max(150),
    type: z.enum(["text", "textarea", "email", "url", "tel", "number", "date", "select", "multiselect", "checkbox"]),
    required: z.boolean(), options: z.array(z.string().min(1).max(150)).max(50),
  })).max(30),
});

const API_URL = (process.env["API_URL"] ?? "").replace(/\/$/, "");
const API_KEY  = process.env["MCP_API_KEY"] ?? "";

if (!API_URL) throw new Error("API_URL environment variable is required");
if (!API_KEY)  throw new Error("MCP_API_KEY environment variable is required");

/* ── HTTP helpers ──────────────────────────────────────────────────── */

async function apiFetch(path: string, init: RequestInit = {}) {
  const url = `${API_URL}/api/mcp${path}`;
  const res  = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-MCP-Api-Key": API_KEY,
      ...(init.headers ?? {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`API error ${res.status}: ${JSON.stringify(body)}`);
  return body;
}

function ok(text: string) {
  return { content: [{ type: "text" as const, text }] };
}

function json(data: unknown) {
  return ok(JSON.stringify(data, null, 2));
}

/* ── Server ────────────────────────────────────────────────────────── */

const server = new McpServer({
  name:    "specialist-crew",
  version: "1.0.0",
});

server.tool("list_client_forms", "List personalized onboarding form templates.", {}, async () => json(await apiFetch("/client-forms")));
server.tool("get_client_form", "Get a form and its admin-only previewUrl.", { id: z.string() },
  async ({ id }) => json(await apiFetch(`/client-forms/${encodeURIComponent(id)}`)));
server.tool("create_client_form", "Create a personalized form before inviting a client. Returns form id and admin-only previewUrl; return this link to the owner. Does not send email.", { definition: clientFormDefinition },
  async ({ definition }) => json(await apiFetch("/client-forms", { method: "POST", body: JSON.stringify(definition) })));
server.tool("update_client_form", "Edit a form for future invitations; previously issued links retain their snapshot.", { id: z.string(), definition: clientFormDefinition },
  async ({ id, definition }) => json(await apiFetch(`/client-forms/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(definition) })));
server.tool("archive_client_form", "Archive a template without deleting submitted company data.", { id: z.string() },
  async ({ id }) => json(await apiFetch(`/client-forms/${encodeURIComponent(id)}`, { method: "DELETE" })));
server.tool("create_client_invitation", "Create an email-bound personalized client invitation. Return the url to the owner to send; does not send email.", {
  email: z.string().email(), companyName: z.string().min(1).max(200), formId: z.string().optional(),
}, async input => json(await apiFetch("/client-invitations", { method: "POST", body: JSON.stringify(input) })));

/* ════════════════════════════════════════════════════════════════════
   META ADS RESULTS
   ════════════════════════════════════════════════════════════════════ */

server.tool(
  "list_meta_ads",
  "List all Meta Ads results rows currently shown in the table on the website.",
  {},
  async () => json(await apiFetch("/meta-ads"))
);

server.tool(
  "create_meta_ads_row",
  "Create a new Meta Ads results row. The row is immediately visible on the website.",
  {
    sector:      z.string().describe("Industry / sector name shown in the table (e.g. 'HVAC', 'Pool Repair')"),
    reach:       z.string().optional().describe("Reach figure shown in the table (e.g. '142,300')"),
    impressions: z.string().optional().describe("Impressions figure (e.g. '312,800')"),
    clicks:      z.string().optional().describe("Clicks figure (e.g. '4,210')"),
    ctr:         z.string().optional().describe("CTR shown as an orange badge (e.g. '2.1%')"),
    conversions: z.string().optional().describe("Key result / conversions — shown in orange bold (e.g. '87 leads')"),
    spend:       z.string().optional().describe("Ad spend (e.g. '$3,200')"),
    sortOrder:   z.number().optional().describe("Display order (lower = first)"),
  },
  async (args) => json(await apiFetch("/meta-ads", {
    method: "POST",
    body:   JSON.stringify(args),
  }))
);

server.tool(
  "update_meta_ads_row",
  "Update one or more fields of an existing Meta Ads results row by ID. Get IDs from list_meta_ads.",
  {
    id:          z.string().describe("Row ID from list_meta_ads"),
    sector:      z.string().optional(),
    reach:       z.string().optional(),
    impressions: z.string().optional(),
    clicks:      z.string().optional(),
    ctr:         z.string().optional(),
    conversions: z.string().optional(),
    spend:       z.string().optional(),
    sortOrder:   z.number().optional(),
  },
  async ({ id, ...rest }) => json(await apiFetch(`/meta-ads/${id}`, {
    method: "PATCH",
    body:   JSON.stringify(rest),
  }))
);

server.tool(
  "delete_meta_ads_row",
  "Permanently delete a Meta Ads results row by ID.",
  { id: z.string().describe("Row ID from list_meta_ads") },
  async ({ id }) => json(await apiFetch(`/meta-ads/${id}`, { method: "DELETE" }))
);

/* ════════════════════════════════════════════════════════════════════
   PORTFOLIO PROJECTS
   ════════════════════════════════════════════════════════════════════ */

server.tool(
  "list_portfolio",
  "List ALL portfolio projects including drafts. Drafts have status='draft' and are NOT visible on the public website until published.",
  {},
  async () => json(await apiFetch("/portfolio"))
);

server.tool(
  "create_portfolio_draft",
  [
    "Create a new portfolio project as a DRAFT.",
    "Drafts are saved in the database and visible in the admin panel but NOT shown on the public website.",
    "The admin must review and call publish_portfolio_project to make it live.",
    "Use this tool when the user asks to add a project, prepare content, or save something for later review.",
  ].join(" "),
  {
    title:       z.string().describe("Project title"),
    description: z.string().optional().describe("Short description of the project"),
    url:         z.string().optional().describe("Link to the live project or case study"),
    imageUrl:    z.string().optional().describe("URL of the cover image"),
    category:    z.string().optional().describe("Category (e.g. 'Meta Ads', 'Web Design')"),
    tags:        z.string().optional().describe("Comma-separated tags"),
    featured:    z.boolean().optional().describe("Mark as featured project"),
    sortOrder:   z.number().optional().describe("Display order (lower = first)"),
  },
  async (args) => {
    const result = await apiFetch("/portfolio", {
      method: "POST",
      body:   JSON.stringify(args),
    });
    return ok(
      `✅ Draft created with ID: ${result.id}\n` +
      `Status: DRAFT — not visible on public site yet.\n` +
      `Use publish_portfolio_project("${result.id}") to make it live.`
    );
  }
);

server.tool(
  "update_portfolio_project",
  "Update the content fields of a portfolio project (draft or published). Use list_portfolio to get IDs.",
  {
    id:          z.string().describe("Project ID from list_portfolio"),
    title:       z.string().optional(),
    description: z.string().optional(),
    url:         z.string().optional(),
    imageUrl:    z.string().optional(),
    category:    z.string().optional(),
    tags:        z.string().optional(),
    featured:    z.boolean().optional(),
    sortOrder:   z.number().optional(),
  },
  async ({ id, ...rest }) => json(await apiFetch(`/portfolio/${id}`, {
    method: "PATCH",
    body:   JSON.stringify(rest),
  }))
);

server.tool(
  "publish_portfolio_project",
  "Publish a draft portfolio project so it appears on the public website. Changes status from 'draft' to 'published'.",
  { id: z.string().describe("Project ID from list_portfolio") },
  async ({ id }) => {
    const result = await apiFetch(`/portfolio/${id}/publish`, { method: "POST" });
    return ok(`✅ Project ${id} is now PUBLISHED and visible on the public website.`);
  }
);

server.tool(
  "unpublish_portfolio_project",
  "Move a published portfolio project back to draft. It will no longer appear on the public website.",
  { id: z.string().describe("Project ID from list_portfolio") },
  async ({ id }) => {
    await apiFetch(`/portfolio/${id}/unpublish`, { method: "POST" });
    return ok(`↩️  Project ${id} moved back to DRAFT — hidden from public site.`);
  }
);

server.tool(
  "delete_portfolio_project",
  "Permanently delete a portfolio project (draft or published).",
  { id: z.string().describe("Project ID from list_portfolio") },
  async ({ id }) => json(await apiFetch(`/portfolio/${id}`, { method: "DELETE" }))
);

/* ── Start ─────────────────────────────────────────────────────────── */

const transport = new StdioServerTransport();
await server.connect(transport);
