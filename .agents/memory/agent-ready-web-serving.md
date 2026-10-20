---
name: Agent-ready web serving
description: Why the public web artifact uses a production Node server rather than static SPA fallback.
---

The public web artifact must run its production Node server instead of using a static `/*` rewrite to `index.html`. Known client routes receive the SPA shell, content routes can negotiate Markdown through `Accept`, and unknown paths receive an actual HTTP 404.

**Why:** A static SPA rewrite returned HTTP 200 for every path and could not vary the homepage response by `Accept`, causing essential agent-readiness checks to fail even though the React 404 page looked correct in a browser.

**How to apply:** Preserve the explicit allowlist for client routes, test response status and `Vary` headers whenever routes change, and add every new public SPA route to both the client router and the server allowlist.

The fixed public-route sitemap must remain independent of the database and authentication middleware. Omit optional modification dates when trustworthy dates are unavailable rather than inventing them.

**Why:** A disabled production database made the sitemap return 503 just to retrieve dates. Browser-style requests could also enter an authentication handshake instead of receiving XML.

**How to apply:** Serve crawler XML before session middleware, retain only public canonical routes, and verify unauthenticated browser and crawler requests return XML directly without redirects. Future dynamic entries must not make the fixed route list unavailable during an outage.

Cloudflare on the published domain can rewrite plaintext email addresses into `/cdn-cgi/l/email-protection` links even when that path does not exist in the application.

**Why:** The published Contact HTML acquired a broken crawlable link that was absent from the source code; this was an edge transformation, not a missing application page.

**How to apply:** Preserve Cloudflare's documented `<!--email_off-->…<!--/email_off-->` exclusions around crawler-visible content containing public email addresses. Diagnose the published HTML as well as the source; do not disguise these false URLs with SPA fallback or unrelated redirects.

Cloudflare also prepends managed content signals and training-crawler restrictions to the published `robots.txt`, even when the origin file only allows crawling and lists the sitemap.

**Why:** SEO audits can report blocked AI bots or inconsistent policies that do not appear anywhere in the repository.

**How to apply:** Compare the live and origin robots responses before editing crawl rules. Keep AI search access separate from training consent; changing the origin alone does not remove Cloudflare-managed restrictions.