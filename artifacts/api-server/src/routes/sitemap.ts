/**
 * Dynamic sitemap handler.
 *
 * Queries the database for last-modified dates per content section:
 *
 *   /    → sitemap_timestamps('portfolio') — advances on any portfolio create/edit/delete
 *   /faq → sitemap_timestamps('faq')       — advances on any FAQ item create/edit/delete
 *   other static pages → today's server date
 *
 * sitemap_timestamps is a small lookup table with one row per content section.
 * It is bumped transactionally by the admin routes on every mutation (including
 * deletes, which MAX(created_at) cannot represent).
 *
 * Falls back to MAX(faq_items.updated_at) / MAX(portfolio.created_at) if no
 * sitemap_timestamps row exists yet (e.g. before first admin write post-deploy).
 *
 * On DB error, responds 503 so crawlers retry rather than caching a stale date.
 *
 * Mounted directly on the Express app at GET /sitemap.xml (not under /api)
 * so it is reachable at https://myspecialistcrew.com/sitemap.xml in production.
 */

import type { RequestHandler } from "express";
import { db, portfolioTable, faqItemsTable, sitemapTimestampsTable } from "@workspace/db";
import { sql, eq } from "drizzle-orm";

const SITE_URL = "https://myspecialistcrew.com";

interface PageDef {
  path: string;
  changefreq: string;
  priority: string;
  dateKey: "portfolio" | "faq" | "today";
}

const PAGES: PageDef[] = [
  { path: "/",        changefreq: "weekly",  priority: "1.0", dateKey: "portfolio" },
  { path: "/contact", changefreq: "monthly", priority: "0.9", dateKey: "today" },
  { path: "/about",   changefreq: "monthly", priority: "0.7", dateKey: "today" },
  { path: "/privacy", changefreq: "monthly", priority: "0.5", dateKey: "today" },
  { path: "/faq",     changefreq: "weekly",  priority: "0.8", dateKey: "faq" },
  { path: "/terms",   changefreq: "monthly", priority: "0.5", dateKey: "today" },
  { path: "/me",      changefreq: "weekly",  priority: "0.7", dateKey: "today" },
];

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function buildXml(dates: { portfolio: string; faq: string; today: string }): string {
  const dateMap: Record<string, string> = {
    portfolio: dates.portfolio,
    faq:       dates.faq,
    today:     dates.today,
  };

  const entries = PAGES.map((page) => {
    const lastmod = dateMap[page.dateKey];
    return `
  <url>
    <loc>${SITE_URL}${page.path}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`;
  }).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}
</urlset>
`;
}

export const sitemapHandler: RequestHandler = async (req, res) => {
  try {
    const today = toIsoDate(new Date());

    // Primary source: sitemap_timestamps rows (updated on every write, including deletes)
    // Fallback: aggregate over the items table (covers pre-migration data or first deploy)
    const [portfolioTs, faqTs, portfolioAgg, faqAgg] = await Promise.all([
      db
        .select({ lastModified: sitemapTimestampsTable.lastModified })
        .from(sitemapTimestampsTable)
        .where(eq(sitemapTimestampsTable.section, "portfolio"))
        .limit(1),
      db
        .select({ lastModified: sitemapTimestampsTable.lastModified })
        .from(sitemapTimestampsTable)
        .where(eq(sitemapTimestampsTable.section, "faq"))
        .limit(1),
      db
        .select({ latest: sql<string>`MAX(${portfolioTable.createdAt})` })
        .from(portfolioTable),
      db
        .select({ latest: sql<string>`MAX(${faqItemsTable.updatedAt})` })
        .from(faqItemsTable),
    ]);

    const portfolioDate =
      portfolioTs[0]?.lastModified
        ? toIsoDate(portfolioTs[0].lastModified)
        : portfolioAgg[0]?.latest
          ? toIsoDate(new Date(portfolioAgg[0].latest))
          : today;

    const faqDate =
      faqTs[0]?.lastModified
        ? toIsoDate(faqTs[0].lastModified)
        : faqAgg[0]?.latest
          ? toIsoDate(new Date(faqAgg[0].latest))
          : today;

    const xml = buildXml({ portfolio: portfolioDate, faq: faqDate, today });

    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    // Cache for 1 hour — fresh enough for crawlers, avoids hammering DB on every request
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.end(xml);
  } catch (err) {
    req.log.error({ err }, "sitemap generation error");
    // 503 tells crawlers to retry rather than caching a bad response
    res.status(503).end("Service temporarily unavailable");
  }
};
