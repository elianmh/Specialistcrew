---
name: Business card schema compatibility
description: Compatibility rule for serving the owner card while production schema changes lag behind deployed code.
---

Public reads for the owner's business card must not require the optional user ownership column. Keep those reads compatible with both the legacy and current table shapes.

**Why:** A successful publish deployed application code that expected the new ownership column, but the production schema remained unchanged, causing the public owner card to return HTTP 500 even though its data was intact.

**How to apply:** When changing card ownership or member-card schema, preserve a legacy-compatible public read path for the owner card until production schema synchronization is independently confirmed.