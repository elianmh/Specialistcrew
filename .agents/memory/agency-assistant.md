---
name: Agency assistant safety and alerts
description: User-approved assistant authority, privacy, notification channels, and model-tool compatibility.
---

The agency assistant is personal to the signed-in staff member and must respect that person's existing CRM permissions. The user approved: “Consultar y ejecutar cambios solo con confirmación” and “Dentro del CRM y por correo”.

**Why:** The user wants an internal agency assistant that knows who is asking, can consult contacts, prices and recorded changes, and can help carry out work without making unilateral changes.

**How to apply:** Keep conversations private between accounts. Present the actual target and before/after values before execution; require a dedicated confirmation action, not a conversational “sí”. Recheck permissions and current values when confirming. Send email alerts only to the authenticated recipient's own account address. Clearly distinguish queued email from delivered email. Never fabricate missing historical prices or claim access to unconnected systems.

Employee-owned external agents are a separate delegation boundary: credentials begin with the assigned employee's card only. The owner can explicitly grant additional per-section CRM access or opt a key into Administrador supremo.

**Why:** The user initially approved CRM access with “mi confirmación antes de cada cambio” and editable section permissions. They later requested an optional “administrador supremo” that can modify the application through the API without asking permission for every change. This is an explicit opt-in exception, not a change to all existing keys or to the internal assistant.

**How to apply:** Keep keys independently revocable. In limited mode preserve employee isolation, permission ceilings and per-change CRM confirmation; card-edit consent alone does not authorize direct CRM changes. Supreme mode requires a separate owner-only, explicit acknowledgement for direct administrative changes and deletions and acts under the granting owner's current authority. Retain the ability to turn it off on the same key. Revocation does not undo completed changes. API key lifecycle remains controlled from the owner's signed-in panel, not by the agent itself. This grants application API functions, not server secrets, arbitrary code execution or Replit-account access.

The user wants reusable service-call guides linked to an opportunity or contact so the reviewed final call summary becomes part of that record's CRM notes.

**Why:** Their callers need structured guidance during a conversation and a durable outcome associated with the right opportunity or contact.

**How to apply:** Keep the staff member's private assistant chat separate from shared CRM call notes. Linking alone is not approval to copy the chat. Let the caller review the summary and destination before saving; preserve existing record notes and owner-edited guide content. A contact's related opportunity is not implicit approval to copy notes there. Starter guides must not invent prices.

CRM responsiveness must use the space remaining after navigation, not just the browser's viewport width.

**Why:** The user reported that expanded CRM navigation inside a narrow preview left only the assistant's conversation column visible and cut off menu labels, even when viewport-based breakpoints considered the screen wide.

**How to apply:** Preserve usable chat space as navigation or panels resize. Use compact, labelled icons instead of clipped navigation text when necessary, and check layouts with navigation both expanded and collapsed.

Do not force low reasoning effort on managed OpenAI tool calls without a real compatibility check.

**Why:** A plain gpt-5.4-mini request accepted low reasoning effort, but the same override with the assistant's tool definitions returned HTTP 400 with the parameter reasoning_effort. Omitting the override made that tool-enabled request succeed.

**How to apply:** Preserve the provider's default reasoning setting for this tool workflow unless a real tool-enabled request confirms a new setting works; a text-only smoke check is insufficient.
