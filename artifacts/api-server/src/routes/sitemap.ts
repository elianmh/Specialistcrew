/**
 * Public route sitemap, independent of database availability.
 * These URLs are fixed routes, not records requiring a database lookup.
 * lastmod is optional: omit it rather than inventing today's modification date
 * or making crawler access depend on the database just to retrieve dates.
 *
 * Mounted directly on the Express app at GET /sitemap.xml (not under /api)
 * so it is reachable at https://myspecialistcrew.com/sitemap.xml in production.
 */

import type { RequestHandler } from "express";

const SITE_URL = "https://myspecialistcrew.com";

interface PageDef {
  path: string;
  changefreq: string;
  priority: string;
}

const PAGES: PageDef[] = [
  { path: "/",        changefreq: "weekly",  priority: "1.0" },
  { path: "/meta-ads-fort-myers", changefreq: "monthly", priority: "0.9" },
  { path: "/agencia-de-marketing-fort-myers", changefreq: "monthly", priority: "0.9" },
  { path: "/web-design-fort-myers", changefreq: "monthly", priority: "0.9" },
  { path: "/auto-dealer-marketing", changefreq: "monthly", priority: "0.9" },
  { path: "/contractor-marketing-fort-myers", changefreq: "monthly", priority: "0.9" },
  { path: "/contact", changefreq: "monthly", priority: "0.9" },
  { path: "/about",   changefreq: "monthly", priority: "0.7" },
  { path: "/privacy", changefreq: "monthly", priority: "0.5" },
  { path: "/faq",     changefreq: "weekly",  priority: "0.8" },
  { path: "/terms",   changefreq: "monthly", priority: "0.5" },
  { path: "/pricing", changefreq: "monthly", priority: "0.9" },
  { path: "/precios", changefreq: "monthly", priority: "0.9" },
  { path: "/me",      changefreq: "weekly",  priority: "0.7" },
];

export function buildXml(): string {
  const entries = PAGES.map((page) => {
    return `
  <url>
    <loc>${SITE_URL}${page.path}</loc>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`;
  }).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}
</urlset>
`;
}

export const sitemapHandler: RequestHandler = (_req, res) => {
  res.status(200);
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.end(buildXml());
};
