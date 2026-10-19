import { pool } from "@workspace/db";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { AssistantError, need, permits, searchInput, boundedResult, type AssistantUser } from "./security";

type Resource = { table: string; columns: string[]; search: string[]; label: string; permission: string; view: string; condition?: string; idColumn?: string; timeColumn?: string };
// Table names, columns and predicates are code-owned; the model never supplies SQL.
export const RESOURCES: Record<string, Resource> = {
  leads: { table: "leads", columns: ["id","name","email","phone","company","opportunity_name","value","status","stage","source","service","budget","timeframe","notes","tags","created_at","updated_at"], search: ["name","company","email","phone","opportunity_name"], label: "Leads CRM", permission: "leads", view: "leads" },
  contacts: { table: "contacts", columns: ["id","name","email","phone","company","notes","tags","source","lead_id","is_client","updated_at"], search: ["name","company","email","phone"], label: "Contactos", permission: "contacts", view: "contacts" },
  clients: { table: "users", columns: ["id","name","email","created_at"], search: ["name","email"], label: "Clientes", permission: "clients", view: "clients", condition: "role='USER'" },
  projects: { table: "projects", columns: ["id","user_id","title","created_at"], search: ["title","user_id"], label: "Proyectos", permission: "clients", view: "clients" },
  tasks: { table: "tasks", columns: ["id","project_id","title","completed","created_at"], search: ["title","project_id"], label: "Tareas", permission: "clients", view: "clients" },
  requests: { table: "project_requests", columns: ["id","user_id","title","type","description","budget","timeline","status","created_at"], search: ["title","description","user_id"], label: "Solicitudes de proyecto", permission: "requests", view: "requests" },
  invoices: { table: "invoices", columns: ["id","client_name","client_email","title","amount","currency","status","due_date","notes","created_at"], search: ["client_name","client_email","title"], label: "Facturas", permission: "invoices", view: "invoices" },
  guides: { table: "call_guides", columns: ["id","title","service","description","price_options","steps","revision","archived","updated_at"], search: ["title","service"], label: "Guías y precios actuales", permission: "call_guides", view: "call_guides" },
  contact_calls: { table: "contact_call_sessions", columns: ["id","contact_id","guide_id","snapshot","data","status","actor_name","created_at","updated_at"], search: ["contact_id","actor_name"], label: "Llamadas de contactos y precios registrados", permission: "contacts", view: "call_guides" },
  calls: { table: "call_sessions", columns: ["id","lead_id","guide_id","snapshot","data","status","actor_name","created_at","updated_at"], search: ["lead_id","guide_id","actor_name"], label: "Llamadas y precios históricos", permission: "leads", view: "leads" },
  lead_history: { table: "lead_activities", columns: ["id","lead_id","event","field","old_value","new_value","actor_name","created_at"], search: ["lead_id","event","field"], label: "Historial de leads", permission: "leads", view: "leads" },
  forms: { table: "client_forms", columns: ["id","definition","archived_at","created_at","updated_at"], search: ["id"], label: "Plantillas y estimados", permission: "clients", view: "forms" },
  submissions: { table: "client_company_profiles", columns: ["user_id","invitation_id","company_name","information","answers","form_definition","created_at","updated_at"], search: ["company_name","user_id","invitation_id"], label: "Perfiles y formularios recibidos", permission: "clients", view: "forms", idColumn: "user_id" },
  estimate_responses: { table: "client_estimate_responses", columns: ["invitation_id","user_id","name","email","answers","submitted_at","created_at"], search: ["invitation_id","user_id","name","email"], label: "Respuestas de estimados", permission: "clients", view: "forms", idColumn: "invitation_id" },
  client_chats: { table: "chats", columns: ["id","user_id","title","messages","created_at"], search: ["title","user_id"], label: "Conversaciones de clientes", permission: "clients", view: "clients" },
  portfolio: { table: "portfolio", columns: ["id","title","description","url","category","tags","featured","active","status","created_at"], search: ["title","description","category"], label: "Portafolio", permission: "portfolio", view: "portfolio" },
  faq: { table: "faq_items", columns: ["id","category","question","answer","active"], search: ["question","answer","category"], label: "Preguntas frecuentes", permission: "faq", view: "faq" },
  meta_ads: { table: "meta_ads_results", columns: ["id","sector","reach","impressions","clicks","ctr","conversions","spend","created_at"], search: ["sector"], label: "Resultados Meta Ads", permission: "meta_ads", view: "meta_ads" },
  audit: { table: "admin_audit_logs", columns: ["id","actor_name","action","method","path","details","created_at"], search: ["actor_name","action","path"], label: "Cambios administrativos registrados", permission: "users", view: "team", condition: "(path NOT LIKE '%/assistant%' OR action='assistant_action_confirmed')" },
  team: { table: "users", columns: ["id","name","email","active","permissions","created_at"], search: ["name","email"], label: "Equipo", permission: "users", view: "team", condition: "role='ADMIN'" },
  pipeline: { table: "pipeline_stages", columns: ["id","label","color","sort_order"], search: ["label"], label: "Etapas del CRM", permission: "leads", view: "leads" },
  business_cards: { table: "business_card", columns: ["id","name","title","company","tagline","tags","slug","links","updated_at"], search: ["name","company","slug"], label: "Tarjetas de negocio", permission: "card", view: "card" },
  website_events: { table: "visitor_events", columns: ["id","visitor_id","event","page","created_at"], search: ["event","page"], label: "Actividad de la web", permission: "analytics", view: "analytics" },
  website_visitors: { table: "visitor_sessions", columns: ["id","device","utm_source","utm_medium","utm_campaign","first_seen","last_seen","page_views","total_events"], search: ["device","utm_source","utm_campaign"], label: "Tráfico y origen de visitantes", permission: "analytics", view: "analytics", timeColumn: "last_seen" },
};
export function capabilities(user: AssistantUser) {
  return [{ key: "website", label: "Contenido público de la web" },
    ...Object.entries(RESOURCES).filter(([, r]) => permits(user, r.permission)).map(([key, r]) => ({ key, label: r.label }))];
}
export type Source = { label: string; url: string };
export async function overview(user: AssistantUser) {
  const counts: Record<string, number | string> = {};
  for (const [key, r] of Object.entries(RESOURCES)) {
    if (!permits(user, r.permission)) continue;
    try {
      const result = await pool.query(`SELECT count(*)::int AS count FROM "${r.table}"${r.condition ? ` WHERE ${r.condition}` : ""}`);
      counts[key] = result.rows[0].count;
    } catch { counts[key] = "No disponible; no asumir cero."; }
  }
  return { currentUser: { name: user.name, email: user.email }, counts, capabilities: capabilities(user), notice: "Los precios y cambios solo existen si quedaron registrados. No hay historial retroactivo inventado." };
}
export async function searchRecords(user: AssistantUser, raw: unknown, sql: {query: (text: string, values?: any[]) => Promise<{rows: any[]}>} = pool) {
  const args = searchInput.parse(raw);
  const r = RESOURCES[args.resource];
  if (!r) throw new AssistantError(400, "Recurso no disponible.");
  need(user, r.permission);
  const clauses = r.condition ? [r.condition] : [];
  const values: unknown[] = [];
  if (args.id) {
    const idColumn = r.idColumn ?? "id";
    values.push(args.id); clauses.push(`"${idColumn}"=$${values.length}`);
  }
  if (args.query?.trim()) {
    values.push(`%${args.query.trim()}%`);
    clauses.push(`(${r.search.map(col => `"${col}"::text ILIKE $${values.length}`).join(" OR ")})`);
  }
  const timeColumn = r.timeColumn ?? ["created_at", "updated_at", "submitted_at"].find(c => r.columns.includes(c));
  if ((args.since || args.until) && !timeColumn) throw new AssistantError(400, "Este recurso no dispone de fecha para filtrar.");
  for (const [value, operator] of [[args.since, ">="], [args.until, "<="]] as const) {
    if (!value) continue;
    values.push(value);
    clauses.push(`"${timeColumn}"${operator}$${values.length}::timestamptz`);
  }
  const where = clauses.length ? ` WHERE ${clauses.join(" AND ")}` : "";
  const count = (await sql.query(`SELECT count(*)::int AS n FROM "${r.table}"${where}`, values)).rows[0].n;
  values.push(args.offset ?? 0);
  const rows = await sql.query(
    `SELECT ${r.columns.map(c => `"${c}"`).join(",")} FROM "${r.table}"${where} ORDER BY ${timeColumn ? `"${timeColumn}" DESC NULLS LAST,` : ""}"${r.idColumn ?? "id"}" LIMIT 21 OFFSET $${values.length}`, values);
  const records = rows.rows.slice(0, 20);
  const sources = records.map(row => ({
    label: `${r.label}: ${String(row.name ?? row.title ?? row.question ?? row.id ?? row.invitation_id).slice(0, 160)}`,
    url: `/admin#${r.view}`,
  }));
  return { data: boundedResult({ records, totalMatches: count, dateField: timeColumn ?? null, hasMore: rows.rows.length > 20, nextOffset: (args.offset ?? 0) + 20 }), sources, permission: r.permission };
}
const PUBLIC_PAGES: Record<string, string> = {
  home: "/", about: "/about", contact: "/contact", privacy: "/privacy",
  meta_ads: "/meta-ads-fort-myers", spanish: "/agencia-de-marketing-fort-myers",
  web_design: "/web-design-fort-myers", contractors: "/contractor-marketing-fort-myers",
  auto_dealers: "/auto-dealer-marketing",
};
export async function websiteContent(key: string) {
  if (key === "faq") {
    const rows = (await pool.query("SELECT category,question,answer FROM faq_items WHERE active=true ORDER BY sort_order,id LIMIT 51")).rows;
    return { data: boundedResult({ faqs: rows.slice(0, 50), hasMore: rows.length > 50 }), sources: [{ label: "Preguntas frecuentes públicas", url: "/faq" }] };
  }
  const path = PUBLIC_PAGES[key];
  if (!path) throw new AssistantError(400, "Página pública desconocida.");
  // Import the existing public serving module by URL at runtime. Bundling its
  // import.meta.url-relative content files into the API would break their paths.
  const publicModuleUrl = pathToFileURL(resolve(process.cwd(), "../specialist-crew/server/content.mjs")).href;
  const publicModule = await import(publicModuleUrl);
  const content = publicModule.getPage(path);
  if (!content) throw new AssistantError(404, "Esa página no tiene contenido público disponible.");
  return { data: boundedResult(content), sources: [{ label: String(content.title), url: path }] };
}
