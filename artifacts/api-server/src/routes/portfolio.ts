import { Router } from "express";
import { db, portfolioTable, metaAdsResultsTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { randomUUID } from "crypto";
import { requireAuth, requireAdmin, requirePermission } from "../middleware/auth";

const router = Router();

// Public route — GET all active + published portfolio items
router.get("/", async (req, res) => {
  try {
    const items = await db
      .select()
      .from(portfolioTable)
      .where(eq(portfolioTable.active, true))
      .orderBy(asc(portfolioTable.sortOrder), asc(portfolioTable.createdAt));
    // Filter out drafts — only show status='published' (or legacy rows without status)
    const published = items.filter(i => !i.status || i.status === "published");
    res.json({ items: published });
  } catch (err) {
    req.log.error({ err }, "portfolio fetch error");
    res.status(500).json({ error: "Server error" });
  }
});

// Public route — GET all meta ads results (ordered by sortOrder)
router.get("/meta-ads-results", async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(metaAdsResultsTable)
      .orderBy(asc(metaAdsResultsTable.sortOrder), asc(metaAdsResultsTable.createdAt));
    res.json({ rows });
  } catch (err) {
    req.log.error({ err }, "meta ads results fetch error");
    res.status(500).json({ error: "Server error" });
  }
});

// Admin routes below — all require auth + admin
router.use(requireAuth, requireAdmin, requirePermission("portfolio"));

router.get("/admin", async (req, res) => {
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

router.post("/admin", async (req, res) => {
  const { title, description, url, imageUrl, videoUrl, category, tags, featured, sortOrder } = req.body;
  if (!title) {
    res.status(400).json({ error: "title required" });
    return;
  }
  try {
    const id = randomUUID();
    await db.insert(portfolioTable).values({
      id,
      title,
      description: description || "",
      url,
      imageUrl: imageUrl || "",
      videoUrl: videoUrl || "",
      category: category || "",
      tags: tags || "",
      featured: !!featured,
      active: true,
      sortOrder: String(sortOrder ?? "0"),
    });
    res.status(201).json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

router.patch("/admin/:id", async (req, res) => {
  const { id } = req.params;
  const { title, description, url, imageUrl, videoUrl, category, tags, featured, active, status, sortOrder } = req.body;
  try {
    await db.update(portfolioTable).set({
      ...(title !== undefined && { title }),
      ...(description !== undefined && { description }),
      ...(url !== undefined && { url }),
      ...(imageUrl !== undefined && { imageUrl }),
      ...(videoUrl !== undefined && { videoUrl }),
      ...(category !== undefined && { category }),
      ...(tags !== undefined && { tags }),
      ...(featured !== undefined && { featured: !!featured }),
      ...(active !== undefined && { active: !!active }),
      ...(status !== undefined && { status }),
      ...(sortOrder !== undefined && { sortOrder: String(sortOrder) }),
    }).where(eq(portfolioTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/admin/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await db.delete(portfolioTable).where(eq(portfolioTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
