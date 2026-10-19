import { z } from "zod/v4";
import { AssistantError, permits, type AssistantUser } from "./assistant/security";

export const AGENT_SECTIONS = [
  { section: "analytics", label: "Analytics", permission: "analytics", resources: ["analytics"], actions: [] },
  { section: "leads", label: "Leads CRM y pipeline", permission: "leads", resources: ["leads", "pipeline", "lead_history", "calls"], actions: ["lead_note", "lead_stage", "lead_value", "lead_update"] },
  { section: "contacts", label: "Contactos", permission: "contacts", resources: ["contacts", "contact_calls"], actions: ["contact_note", "contact_update"] },
  { section: "clients", label: "Clientes y tareas", permission: "clients", resources: ["clients", "projects", "tasks"], actions: ["task_completed"] },
  { section: "forms", label: "Formularios y estimados", permission: "clients", resources: ["forms", "submissions", "estimate_responses"], actions: [] },
  { section: "requests", label: "Project Requests", permission: "requests", resources: ["requests"], actions: [] },
  { section: "faq", label: "FAQ Questions", permission: "faq", resources: ["faq"], actions: [] },
  { section: "call_guides", label: "Flujo de llamadas y precios", permission: "call_guides", resources: ["guides"], actions: ["guide_price"] },
  { section: "assistant", label: "Asistente: mis conversaciones", permission: "self", resources: ["assistant"], actions: [] },
  { section: "invoices", label: "Facturas", permission: "invoices", resources: ["invoices"], actions: [] },
  { section: "portfolio", label: "Portafolio", permission: "portfolio", resources: ["portfolio"], actions: [] },
  { section: "meta_ads", label: "Meta Ads", permission: "meta_ads", resources: ["meta_ads"], actions: [] },
  { section: "notifications", label: "Mis notificaciones", permission: "self", resources: ["notifications"], actions: ["notification"] },
  { section: "team", label: "Equipo e historial administrativo", permission: "users", resources: ["team", "audit"], actions: [] },
];
export const crmPermissionsInput = z.array(z.object({
  section: z.string().refine(s => AGENT_SECTIONS.some(p => p.section === s), "Sección no disponible."),
  read: z.boolean(), propose: z.boolean(),
}).strict()).max(20).refine(p => new Set(p.map(v => v.section)).size === p.length, "No repitas secciones.")
  .refine(p => p.every(v => !v.propose || v.read), "Proponer cambios requiere lectura.")
  .refine(p => p.every(v => !v.propose || AGENT_SECTIONS.find(s => s.section === v.section)!.actions.length > 0), "Esta sección solo admite consultas.");
export type CrmPermission = z.infer<typeof crmPermissionsInput>[number];
export function validateCrmGrants(target: AssistantUser, raw: unknown): CrmPermission[] {
  const grants = crmPermissionsInput.parse(raw).filter(v => v.read);
  for (const g of grants) {
    const s = AGENT_SECTIONS.find(s => s.section === g.section)!;
    if (!permits(target, s.permission) || (g.propose && s.section === "call_guides" && target.permissions.length !== 0))
      throw new AssistantError(403, `El perfil no tiene permiso para delegar ${s.label}.`);
  }
  return grants;
}
export function requireCrmGrant(raw: unknown, target: AssistantUser, value: string, mode: "read" | "propose") {
  const section = AGENT_SECTIONS.find(s => (mode === "read" ? s.resources : s.actions).includes(value));
  if (!section) throw new AssistantError(400, "Recurso o acción no disponible en esta API.");
  const grants = validateCrmGrants(target, raw);
  if (!grants.some(g => g.section === section.section && g[mode]))
    throw new AssistantError(403, "Esta clave no tiene ese permiso de sección.");
  return section;
}
