---
name: Agent-ready web serving
description: Why the public web artifact uses a production Node server rather than static SPA fallback.
---

The public web artifact must run its production Node server instead of using a static `/*` rewrite to `index.html`. Known client routes receive the SPA shell, content routes can negotiate Markdown through `Accept`, and unknown paths receive an actual HTTP 404.

**Why:** A static SPA rewrite returned HTTP 200 for every path and could not vary the homepage response by `Accept`, causing essential agent-readiness checks to fail even though the React 404 page looked correct in a browser.

**How to apply:** Preserve the explicit allowlist for client routes, test response status and `Vary` headers whenever routes change, and add every new public SPA route to both the client router and the server allowlist.