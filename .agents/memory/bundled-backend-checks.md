---
name: Bundled backend test checks
description: Avoid transport worker path failures when bundling isolated API tests.
---

Keep Pino external when bundling isolated backend tests with esbuild.

**Why:** Inlining Pino in a temporary CommonJS test bundle relocated its development transport lookup into the bundle's cache directory, causing missing worker.js errors after the test had already ended. This was a test packaging error, not an application worker failure.

**How to apply:** Use --external:pino for focused test bundles that import the application logger. Preserve the application's existing production build, which explicitly packages its logging workers.
