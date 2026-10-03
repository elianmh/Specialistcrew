---
name: specialist-crew-mcp
description: Manage Specialist Crew CRM content via MCP tools. Use when the user asks to update Meta Ads results, add/edit/publish portfolio projects, or manage content in the admin panel using Claude. Covers all MCP tool calls, screenshot interpretation workflow, and draft→publish flow.
---

# Specialist Crew MCP — Content Management

This skill lets you manage live content on **myspecialistcrew.com** directly from Claude using the MCP server connected to the Specialist Crew API.

## Connection

The REST API at `/api/mcp/` authenticates with `X-MCP-Api-Key`. The remote MCP protocol endpoint at `/api/mcp-remote` uses an OAuth Bearer token. Use the endpoint and authentication method configured for your agent; a 401 indicates missing or invalid authentication.

- **Dev API:** Replit dev URL (changes per session)
- **Production API:** `https://<published-domain>/api/mcp/`

---

## Available Tools

### Personalized Client Forms

| Tool | Purpose |
|---|---|
| `list_client_forms` | List reusable form templates |
| `get_client_form` | Get a definition and its admin-only `previewUrl` |
| `create_client_form` | Save `{definition}` and return the form ID plus `previewUrl` |
| `update_client_form` | Save `{id, definition}` for future invitations |
| `archive_client_form` | Archive without deleting submitted profiles or existing invitations |
| `delete_client_form` | Permanently delete a reusable template by ID; preserve invitation/profile snapshots |
| `create_client_invitation` | Supply `{companyName, formId?, email?}`; returns a first-account-bound client `url` |

**Owner review workflow:** create/customize the form first, return its `previewUrl` to the owner for review, then create an invitation when requested and return its `url` to the owner to send. Email is optional. Neither operation emails anyone automatically. Preview links require an administrator with Clients permission. Client links bind to the first verified account, expire after 14 days, and deny access to other accounts. If an email was supplied, that verified email is required to claim the link.

Admin and agent share the same saved templates, regardless of who created them. Use `list_client_forms` to find the exact ID, then `get_client_form` before editing the complete definition with `update_client_form`. Confirm the owner's intention before `delete_client_form({id})`: permanent template deletion cannot be undone, but existing invitations and received responses retain their independent snapshots. REST equivalents: `GET/POST /api/mcp/client-forms`, `GET/PUT /api/mcp/client-forms/:id`, `DELETE /api/mcp/client-forms/:id` to archive, and `DELETE /api/mcp/client-forms/:id/permanent` to permanently delete.

Form definitions contain `title`, `description`, `submitLabel`, `coreFields` and `customFields`. For intake only, core fields are `{key,label,enabled,required}`; `companyName` and `contactName` must remain enabled and required. Other intake keys: `phone`, `industry`, `website`, `socialLinks`, `currentNetworks`, `targetNetworks`, `videoProduction`, `advertisingPlatforms`, `services`, `goals`. Estimates and question-only templates use `coreFields: []`.

Custom fields are `{id,label,type,required,options}`. IDs are unique lowercase snake-case strings (max 40 characters; reserved prototype names forbidden). Supported types: `text`, `textarea`, `email`, `url`, `tel`, `number`, `date`, `select`, `multiselect`, `checkbox`. `options` must be nonempty and unique for selection fields; use `[]` for other types. At most 30 custom questions.

### Estimates, questions, and combined templates

The same template CRUD supports `kind: "estimate"` (content, with optional questions), `kind: "questionnaire"` (questions only), or `"intake"` (legacy company onboarding; also the default).

- `estimate`: use `coreFields: []` and `contentSections: [{title, body, columns?, rows?}]`. Text is plain multiline text, not HTML or Markdown. Optional tables have up to 6 columns and 50 rows, with one cell per column. Each section title is at most 200 characters, body 12,000, table heading 150, and cell 1,500. Up to 30 sections.
- Add `customFields` to the estimate for a mixed estimate-and-questions experience. Leave it `[]` for an estimate without questions. Define price/package choices as ordinary `select` questions if requested; displaying prices is not checkout.
- `questionnaire`: use `coreFields: []`, at least one `customField`, and no content sections. It collects name and verified email before showing the questions, without registering a client company.
- `intake`: keep mandatory visible/required `companyName` and `contactName`; completion creates the company profile as before.
- For every kind, omit `email` when calling `create_client_invitation` to generate a link without knowing the client's email. The FIRST verified account to register/open the form claims the link atomically. Afterwards only that account can access it. Knowing the URL alone does not expose the contents. If an email is supplied, only that verified email/account can claim it.
- The link lasts 14 days. Return the invitation URL to the owner to share; do not substitute the admin-only template preview URL. Creating a template or invitation sends no email.
- Sending the completed form queues separate confirmation emails to the prospect and the website's configured notification inbox. Duplicate submissions do not create extra jobs. Delivery retries automatically; admin tracking distinguishes pending, sent and failed. Development queues mail without sending to real recipients; production delivers it.

Example shape (illustrative only, not a saved record):
```json
{"kind":"estimate","title":"Estimado personalizado","description":"","submitLabel":"Enviar respuestas","coreFields":[],"contentSections":[{"title":"Servicios y precios","body":"Alcance preparado por el agente.","columns":["Paquete","Precio"],"rows":[["Paquete solicitado","Precio confirmado por el propietario"]]}],"customFields":[{"id":"comentarios","label":"¿Qué deseas aclarar?","type":"textarea","required":false,"options":[]}]}
```

Existing invitations and received responses retain a snapshot of their form. Template edits affect future invitations only. Intake clients may update their own profile and answers in the existing portal; estimates and questionnaires do not automatically convert prospects into clients. Service selections remain interests, not purchases.

**REST alternative** using the existing `X-MCP-Api-Key` header:
- `GET/POST /api/mcp/client-forms`
- `GET/PUT/DELETE /api/mcp/client-forms/{id}` (DELETE archives)
- `POST /api/mcp/client-invitations`

REST form writes use the definition directly in the body (MCP tools wrap it as `definition`). Never put the API key into links, browser code, example responses or chat. Give access only to trusted agents: this is the same privileged key used by the other content tools.

### Meta Ads Results

| Tool | Purpose |
|---|---|
| `list_meta_ads` | Fetch all rows currently in the table |
| `create_meta_ads_row` | Add a new row (visible immediately) |
| `update_meta_ads_row` | Patch any fields by row ID |
| `delete_meta_ads_row` | Permanently remove a row |

**Row fields:**
- `sector` — Industry label shown in the table (required)
- `reach` — e.g. `"142,300"`
- `impressions` — e.g. `"312,800"`
- `clicks` — e.g. `"4,210"`
- `ctr` — shown as orange badge, e.g. `"2.1%"`
- `conversions` — key result shown in orange bold, e.g. `"87 leads"`
- `spend` — ad budget, e.g. `"$3,200"`
- `sortOrder` — integer, lower = appears first

### Portfolio Projects

| Tool | Purpose |
|---|---|
| `list_portfolio` | List ALL projects including drafts |
| `create_portfolio_draft` | Create a new draft (NOT visible on site yet) |
| `update_portfolio_project` | Edit content fields by ID |
| `publish_portfolio_project` | Make a draft live on the public website |
| `unpublish_portfolio_project` | Move published → draft (hides from site) |
| `delete_portfolio_project` | Permanently delete |

**Project fields:**
- `title` — required
- `description` — short blurb
- `url` — link to the live project or case study
- `imageUrl` — cover image URL
- `category` — e.g. `"Meta Ads"`, `"Web Design"`
- `tags` — comma-separated, e.g. `"ecommerce,shopify,meta"`
- `featured` — boolean, shows as starred
- `sortOrder` — integer

**Status flow:**
```
create_portfolio_draft  →  (admin reviews in panel)  →  publish_portfolio_project
                                                    ↑
                              unpublish_portfolio_project (to revise)
```

Drafts show a yellow **Draft** badge in the admin and never appear on the public site. Publishing sets `status='published'` and `active=true`.

---

## Workflow: Update Meta Ads from a Screenshot

When the user shares a screenshot of the current table or new campaign data:

1. Call `list_meta_ads` to see current rows and their IDs.
2. Compare screenshot data to existing rows by sector name.
3. For rows that changed: call `update_meta_ads_row` with only the changed fields.
4. For new rows not in the DB: call `create_meta_ads_row`.
5. For rows in the DB not in the screenshot (if user says to remove them): call `delete_meta_ads_row`.
6. Confirm changes with a summary.

**Example exchange:**
> User: "Here's the new HVAC data — CTR went to 3.4%, 102 leads, spend $4,100"
> 1. `list_meta_ads` → find HVAC row, get its ID
> 2. `update_meta_ads_row({ id: "...", ctr: "3.4%", conversions: "102 leads", spend: "$4,100" })`
> 3. Reply: "Updated HVAC row — CTR is now 3.4%, 102 leads, $4,100 spend."

---

## Workflow: Add a Portfolio Project (Draft → Publish)

1. User describes the project or pastes content.
2. Call `create_portfolio_draft` with all available fields.
3. Report the created ID and confirm it is **Draft** (not live yet).
4. User reviews it in the admin panel (Portfolio section → yellow "Draft" badge).
5. User tells you to publish: call `publish_portfolio_project({ id: "..." })`.
6. Confirm it is now live on the public site.

**Example:**
> User: "Agrega un proyecto: Pergola Campaign de HVAC Solutions, Meta Ads, resultados de 87 leads"
> → `create_portfolio_draft({ title: "Pergola Campaign", category: "Meta Ads", description: "87 leads generados para HVAC Solutions", tags: "meta ads,hvac,leads" })`
> → Reply: "Draft creado (ID: abc123). Puedes verlo en el panel admin con el badge 'Draft'. Cuando quieras que aparezca en el sitio dime y lo publico."

---

## Key Rules

- **Never publish without the user's explicit approval.** Always create as draft first unless the user specifically says "publish it now."
- **IDs are UUIDs** — always call `list_meta_ads` or `list_portfolio` first to get them; never guess.
- **sortOrder** controls display order — ask the user if order matters before assigning.
- **imageUrl** is a full URL or a local path like `/portfolio/name.png` — confirm with the user before setting.
- If a tool call fails with a network error, remind the user that the MCP server must be running locally and connected to Claude Desktop.

---

## Admin Panel Reference

- **Portfolio section** → shows all projects including drafts. Yellow "Draft" badge = not live. Green "Publish" button makes it live.
- **Meta Ads Results section** → directly reflects what the public table shows. Changes via MCP are instant.
- **Public URL:** `myspecialistcrew.com` → "Numbers that speak for themselves" section shows the Meta Ads table. Portfolio projects appear in "Our Projects" section.
