---
name: Agency assistant safety and alerts
description: User-approved assistant authority, privacy, notification channels, and model-tool compatibility.
---

The agency assistant is personal to the signed-in staff member and must respect that person's existing CRM permissions. The user approved: “Consultar y ejecutar cambios solo con confirmación” and “Dentro del CRM y por correo”.

**Why:** The user wants an internal agency assistant that knows who is asking, can consult contacts, prices and recorded changes, and can help carry out work without making unilateral changes.

**How to apply:** Keep conversations private between accounts. Present the actual target and before/after values before execution; require a dedicated confirmation action, not a conversational “sí”. Recheck permissions and current values when confirming. Send email alerts only to the authenticated recipient's own account address. Clearly distinguish queued email from delivered email. Never fabricate missing historical prices or claim access to unconnected systems.

Employee-owned external agents are a separate delegation boundary: credentials begin with the assigned employee's card only. The owner can explicitly grant additional per-section CRM access.

**Why:** The user initially requested hired employees' card agents, then approved CRM access with “mi confirmación antes de cada cambio” and requested adding/removing section permissions on existing keys in the same creation screen. Sharing the agency's global MCP credential would bypass those limits.

**How to apply:** Keep keys independently revocable; preserve employee card isolation and the employee account's permission ceiling. The owner manages section grants on the existing key. Explicit consent for direct card edits never permits direct CRM writes: each CRM change needs a separate owner confirmation. Removing permissions must also block pending proposals.

The user wants reusable service-call guides linked to an opportunity or contact so the reviewed final call summary becomes part of that record's CRM notes.

**Why:** Their callers need structured guidance during a conversation and a durable outcome associated with the right opportunity or contact.

**How to apply:** Keep the staff member's private assistant chat separate from shared CRM call notes. Linking alone is not approval to copy the chat. Let the caller review the summary and destination before saving; preserve existing record notes and owner-edited guide content. A contact's related opportunity is not implicit approval to copy notes there. Starter guides must not invent prices.

CRM responsiveness must use the space remaining after navigation, not just the browser's viewport width.

**Why:** The user reported that expanded CRM navigation inside a narrow preview left only the assistant's conversation column visible and cut off menu labels, even when viewport-based breakpoints considered the screen wide.

**How to apply:** Preserve usable chat space as navigation or panels resize. Use compact, labelled icons instead of clipped navigation text when necessary, and check layouts with navigation both expanded and collapsed.

Do not force low reasoning effort on managed OpenAI tool calls without a real compatibility check.

**Why:** A plain gpt-5.4-mini request accepted low reasoning effort, but the same override with the assistant's tool definitions returned HTTP 400 with the parameter reasoning_effort. Omitting the override made that tool-enabled request succeed.

**How to apply:** Preserve the provider's default reasoning setting for this tool workflow unless a real tool-enabled request confirms a new setting works; a text-only smoke check is insufficient.
