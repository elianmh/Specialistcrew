/**
 * MCP API routes — authenticated via X-MCP-Api-Key header.
 * These endpoints are consumed by the MCP server (packages/mcp-server)
 * so Claude can manage Meta Ads results and Portfolio projects.
 */
import { Router, type RequestHandler } from "express";
import { db, portfolioTable, metaAdsResultsTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { randomUUID } from "crypto";
import { createClientFormsRouter, formHandler } from "./client-forms";
import { issueClientInvitation, externalInvitationActor, formSiteOrigin } from "../lib/client-forms";

const router = Router();

/* ── Auth middleware ──────────────────────────────────────────────── */
const requireMcpKey: RequestHandler = (req, res, next) => {
  const provided = req.headers["x-mcp-api-key"];
  const expected  = process.env["MCP_API_KEY"];
  if (!expected) {
    res.status(503).json({ error: "MCP_API_KEY not configured on server" });
    return;
  }
  if (provided !== expected) {
    res.status(401).json({ error: "Invalid or missing X-MCP-Api-Key" });
    return;
  }
  next();
};

router.use(requireMcpKey);
router.use("/client-forms", createClientFormsRouter(true));
router.post("/client-invitations", formHandler(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.status(201).json(await issueClientInvitation(req.body, await externalInvitationActor(), formSiteOrigin(req)));
}));

/* ── Meta Ads Results ─────────────────────────────────────────────── */

router.get("/meta-ads", async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(metaAdsResultsTable)
      .orderBy(asc(metaAdsResultsTable.sortOrder), asc(metaAdsResultsTable.createdAt));
    res.json({ rows });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/meta-ads", async (req, res) => {
  const { sector, reach, impressions, clicks, ctr, conversions, spend, imageUrl, sortOrder } = req.body as {
    sector: string; reach?: string; impressions?: string; clicks?: string;
    ctr?: string; conversions?: string; spend?: string; imageUrl?: string; sortOrder?: number;
  };
  if (!sector?.trim()) { res.status(400).json({ error: "sector is required" }); return; }
  try {
    const id = randomUUID();
    await db.insert(metaAdsResultsTable).values({
      id, sector: sector.trim(),
      reach: reach || "", impressions: impressions || "",
      clicks: clicks || "", ctr: ctr || "",
      conversions: conversions || "", spend: spend || "",
      imageUrl: imageUrl || "", sortOrder: sortOrder ?? 0,
    });
    res.status(201).json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

router.patch("/meta-ads/:id", async (req, res) => {
  const { id } = req.params;
  const body = req.body as Partial<{
    sector: string; reach: string; impressions: string; clicks: string;
    ctr: string; conversions: string; spend: string; imageUrl: string; sortOrder: number;
  }>;
  try {
    await db.update(metaAdsResultsTable).set({
      ...(body.sector      !== undefined && { sector:      body.sector }),
      ...(body.reach       !== undefined && { reach:       body.reach }),
      ...(body.impressions !== undefined && { impressions: body.impressions }),
      ...(body.clicks      !== undefined && { clicks:      body.clicks }),
      ...(body.ctr         !== undefined && { ctr:         body.ctr }),
      ...(body.conversions !== undefined && { conversions: body.conversions }),
      ...(body.spend       !== undefined && { spend:       body.spend }),
      ...(body.imageUrl    !== undefined && { imageUrl:    body.imageUrl }),
      ...(body.sortOrder   !== undefined && { sortOrder:   body.sortOrder }),
    }).where(eq(metaAdsResultsTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/meta-ads/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await db.delete(metaAdsResultsTable).where(eq(metaAdsResultsTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Portfolio Projects ───────────────────────────────────────────── */

// List all (including drafts) — drafts have status='draft'
router.get("/portfolio", async (req, res) => {
  try {
    const items = await db
      .select()
      .from(portfolioTable)
      .orderBy(asc(portfolioTable.sortOrder), asc(portfolioTable.createdAt));
    res.json({ items });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// Create a new project — always starts as draft
router.post("/portfolio", async (req, res) => {
  const { title, description, url, imageUrl, category, tags, featured, sortOrder } = req.body as {
    title: string; description?: string; url?: string; imageUrl?: string;
    category?: string; tags?: string; featured?: boolean; sortOrder?: number;
  };
  if (!title?.trim()) { res.status(400).json({ error: "title is required" }); return; }
  try {
    const id = randomUUID();
    await db.insert(portfolioTable).values({
      id,
      title: title.trim(),
      description: description || "",
      url: url || "",
      imageUrl: imageUrl || "",
      category: category || "",
      tags: tags || "",
      featured: !!featured,
      active: false,          // not active until published
      status: "draft",        // always draft on creation
      sortOrder: String(sortOrder ?? "0"),
    });
    res.status(201).json({ ok: true, id, status: "draft" });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// Update any fields (except status — use /publish or /unpublish)
router.patch("/portfolio/:id", async (req, res) => {
  const { id } = req.params;
  const { title, description, url, imageUrl, category, tags, featured, sortOrder } = req.body as Partial<{
    title: string; description: string; url: string; imageUrl: string;
    category: string; tags: string; featured: boolean; sortOrder: number;
  }>;
  try {
    await db.update(portfolioTable).set({
      ...(title       !== undefined && { title }),
      ...(description !== undefined && { description }),
      ...(url         !== undefined && { url }),
      ...(imageUrl    !== undefined && { imageUrl }),
      ...(category    !== undefined && { category }),
      ...(tags        !== undefined && { tags }),
      ...(featured    !== undefined && { featured: !!featured }),
      ...(sortOrder   !== undefined && { sortOrder: String(sortOrder) }),
    }).where(eq(portfolioTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// Publish: status='published', active=true → appears on public site
router.post("/portfolio/:id/publish", async (req, res) => {
  const { id } = req.params;
  try {
    await db.update(portfolioTable)
      .set({ status: "published", active: true })
      .where(eq(portfolioTable.id, id));
    res.json({ ok: true, status: "published" });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// Unpublish: back to draft, active=false
router.post("/portfolio/:id/unpublish", async (req, res) => {
  const { id } = req.params;
  try {
    await db.update(portfolioTable)
      .set({ status: "draft", active: false })
      .where(eq(portfolioTable.id, id));
    res.json({ ok: true, status: "draft" });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// Delete
router.delete("/portfolio/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await db.delete(portfolioTable).where(eq(portfolioTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
