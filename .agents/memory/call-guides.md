---
name: CRM call guides
description: Product scope and history-preservation rules for guided CRM calls.
---

The user wants “varias guías por servicio, todas editables por mí.” Callers need structured steps they can fill gradually, notes, and service/price options controlled by the owner.

**Why:** The user approved separate guides by service rather than one universal script, to structure the team's CRM calls.

**How to apply:** Keep owner configuration separate from caller responses. Let callers save partial progress and resume; do not require every question just to save an unfinished call.

Call guides must work with either an opportunity or an existing contact as the destination.

**Why:** The user explicitly asked for opportunity or contact linking, not a lead-only workflow.

**How to apply:** Treat contacts as first-class call destinations; do not create or convert an opportunity merely to use a guide. Keep answers, notes, selected prices and history attached to the selected record. Changing targets must not transfer another person's answers or silently discard unsaved progress. Respect the corresponding contacts/leads permission.

Preserve the guide and price version used for an existing call when its template is edited or archived.

**Why:** Changing today's sales script or prices must not silently rewrite the record of what a caller previously discussed.

**How to apply:** New calls use the current active guide; existing calls retain their snapshot. Archive rather than destroy templates with history.

Use narrowly scoped additive migrations for this feature, not a forced full-schema push.

**Why:** The development database has unrelated existing schema differences that can cause a global push to offer truncating business-card data.

**How to apply:** Preserve unrelated records and constraints. Do not accept a truncate prompt or use force to install call-guide tables.
