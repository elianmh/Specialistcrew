import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { getPage, pageToHtml, pageToMarkdown, escapeHtml, SITE_URL, spanishAgencyPath } from "./content.mjs";
import { webDesignPath } from "./web-design.mjs";
import { autoDealerPath } from "./auto-dealer.mjs";
import { contractorPath } from "./contractor.mjs";
import { SCHEMA_ID, getLanguageAlternates, serializeStructuredData } from "../shared/structured-data.mjs";

const MIME = {
  ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8", ".mp4": "video/mp4", ".png": "image/png",
  ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8", ".webp": "image/webp",
  ".woff2": "font/woff2",
};
export const EXACT_ROUTES = new Set(["/", contractorPath, autoDealerPath, webDesignPath, "/meta-ads-fort-myers", spanishAgencyPath, "/about", "/contact", "/privacy", "/faq", "/terms", "/pricing", "/precios", "/portal", "/admin", "/auth/callback", "/login", "/signup", "/me", "/bienvenida"]);
export const PREFIX_ROUTES = ["/sign-in", "/sign-up", "/em/"];

export function isSpaRoute(pathname) {
  return /^\/formularios\/[a-f0-9-]{36}$/.test(pathname) || EXACT_ROUTES.has(pathname) || PREFIX_ROUTES.some(prefix => pathname === prefix || pathname.startsWith(`${prefix}/`) || (prefix.endsWith("/") && pathname.startsWith(prefix)));
}

function acceptsMarkdown(header = "") {
  return header.toLowerCase().split(",").some(value => value.trim().startsWith("text/markdown"));
}

function stripStructuredData(html) {
  return html.replace(/<script\b(?=[^>]*\btype=["']application\/ld\+json["'])[^>]*>[\s\S]*?<\/script>/gi, "");
}

function injectStaticContent(indexHtml, page) {
  indexHtml = stripStructuredData(indexHtml);
  // Cloudflare otherwise turns public email text into /cdn-cgi/l/email-protection
  // links, which our origin does not serve. Keep crawler-visible content intact.
  let html = indexHtml.replace(/<div id="root">[\s\S]*?<\/div>/, `<div id="root"><!--email_off-->${pageToHtml(page)}<!--/email_off--></div>`);
  html = html.replace(/<html\b[^>]*>/, `<html lang="${page.lang ?? "en"}">`)
    .replace(/<meta property="og:locale" content="[^"]*"\s*\/?>/, `<meta property="og:locale" content="${page.lang === "es" ? "es_US" : "en_US"}" />`)
    .replace(/<link\b(?=[^>]*rel="alternate")(?=[^>]*hreflang=)[^>]*>/g, "");
  const alternates = getLanguageAlternates(page.path).map(([lang, path]) =>
    `<link rel="alternate" hreflang="${lang}" href="${SITE_URL}${path}" />`).join("");
  html = html.replace("</head>", `${alternates}</head>`);
  if (page.path) {
    const url = `${SITE_URL}${page.path}`;
    const socialImage = page.image ? (page.image.startsWith("http") ? page.image : `${SITE_URL}${page.image}`) : `${SITE_URL}/opengraph.jpg`;
    html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(page.title)}</title>`)
      .replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${url}" />`)
      .replace(/<meta (name|property)="(description|og:title|twitter:title|og:description|twitter:description|og:url|og:image|twitter:image)" content="[^"]*"\s*\/?>/g,
        (_tag, attr, key) => {
          const val = key === "og:url"
            ? url
            : key === "og:image" || key === "twitter:image"
              ? socialImage
              : key.endsWith("title")
                ? page.title
                : page.description;
          return `<meta ${attr}="${key}" content="${escapeHtml(val)}" />`;
        });
    if (page.image) {
      html = html.replace("</head>", `<meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta property="og:image:alt" content="${escapeHtml(page.title)}" /></head>`);
    }
    if (page.structuredData) {
      html = html.replace("</head>", `<script type="application/ld+json" id="${SCHEMA_ID}">${serializeStructuredData(page.structuredData)}</script></head>`);
    }
  }
  return html;
}

function send(res, status, body, type) {
  res.statusCode = status;
  res.setHeader("Content-Type", type);
  res.setHeader("Vary", "Accept, Accept-Encoding");
  res.setHeader("Cache-Control", status === 200 ? "public, max-age=300" : "no-store");
  res.end(body);
}

export function createAppServer(distDir) {
  const root = normalize(distDir);
  const indexPath = join(root, "index.html");
  return createServer((req, res) => {
    const url = new URL(req.url || "/", "http://localhost");
    let pathname;
    try { pathname = decodeURIComponent(url.pathname); }
    catch { return send(res, 400, "# Bad request\n", "text/markdown; charset=utf-8"); }

    if (pathname === "/meta-ads-fort-myers/" || pathname === `${spanishAgencyPath}/` || pathname === `${webDesignPath}/` || pathname === `${autoDealerPath}/` || pathname === `${contractorPath}/` || pathname === "/pricing/" || pathname === "/precios/") {
      res.writeHead(301, { Location: `${pathname.slice(0, -1)}${url.search}` });
      return res.end();
    }

    const candidate = normalize(join(root, pathname));
    const insideRoot = relative(root, candidate);
    if (insideRoot && !insideRoot.startsWith("..") && !insideRoot.includes(`..${process.platform === "win32" ? "\\" : "/"}`) && existsSync(candidate) && statSync(candidate).isFile()) {
      res.statusCode = 200;
      res.setHeader("Content-Type", MIME[extname(candidate).toLowerCase()] || "application/octet-stream");
      res.setHeader("Vary", "Accept-Encoding");
      res.setHeader("Cache-Control", pathname.includes("/assets/") ? "public, max-age=31536000, immutable" : "public, max-age=300");
      return req.method === "HEAD" ? res.end() : createReadStream(candidate).pipe(res);
    }

    const page = getPage(pathname);
    if (page && acceptsMarkdown(req.headers.accept)) {
      return send(res, 200, pageToMarkdown(page), "text/markdown; charset=utf-8");
    }
    if (isSpaRoute(pathname) && existsSync(indexPath)) {
      let html = page ? injectStaticContent(readFileSync(indexPath, "utf8"), page) : stripStructuredData(readFileSync(indexPath, "utf8")).replace(/<link\b(?=[^>]*rel="alternate")(?=[^>]*hreflang=)[^>]*>/g, "");
      if (pathname === "/bienvenida" || pathname.startsWith("/formularios/")) {
        res.setHeader("X-Robots-Tag", "noindex, nofollow");
        res.setHeader("Referrer-Policy", "no-referrer");
        html = html.replace(/<meta name="robots" content="[^"]*"\s*\/?>/, '<meta name="robots" content="noindex, nofollow" /><meta name="referrer" content="no-referrer" />');
      }
      return send(res, 200, req.method === "HEAD" ? "" : html, "text/html; charset=utf-8");
    }
    return send(
      res,
      404,
      "# Not found\n\nThis resource does not exist. See https://myspecialistcrew.com/sitemap.xml or https://myspecialistcrew.com/llms.txt for available content.\n",
      "text/markdown; charset=utf-8",
    );
  });
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const here = fileURLToPath(new URL(".", import.meta.url));
  const server = createAppServer(join(here, "..", "dist", "public"));
  const port = Number(process.env.PORT || 4173);
  server.listen(port, "0.0.0.0", () => console.log(`Specialist Crew web server listening on ${port}`));
}