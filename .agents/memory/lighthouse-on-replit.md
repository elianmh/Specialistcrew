---
name: Lighthouse on Replit
description: Environment-specific setup for reliable Lighthouse audits in this workspace.
---

Run Lighthouse against a production Vite preview, not the development workflow. Lighthouse 13 treats mobile as the default and only accepts named presets such as `desktop`; `mobile` is no longer a valid preset value. Set `CHROME_PATH` from Replit's managed Playwright Chromium executable environment variable.

**Why:** Development audits reported unminified assets and distorted performance, while Lighthouse initially failed because it could not auto-discover Chromium and rejected the old mobile preset syntax.

**How to apply:** Build first, start `vite preview` on a separate port, set the managed Chromium path, run mobile without a preset, and run desktop with the desktop preset.