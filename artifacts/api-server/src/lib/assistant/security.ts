import { z } from "zod/v4";

export type AssistantUser = { id: string; email: string; name: string | null; role: string; active: boolean; permissions: string[] };
export class AssistantError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export const permits = (user: AssistantUser, permission: string) =>
  user.role === "ADMIN" && user.active && (permission === "self" || permission === "public" || user.permissions.length === 0 || user.permissions.includes(permission) ||
    (permission === "call_guides" && (user.permissions.includes("leads") || user.permissions.includes("contacts"))));
export const owner = (user: AssistantUser) => user.role === "ADMIN" && user.active && user.permissions.length === 0;
export function need(user: AssistantUser, permission: string) {
  if (!permits(user, permission)) throw new AssistantError(403, "No tienes permiso para consultar o modificar esa sección.");
}
export const preferencesInput = z.object({
  inApp: z.boolean(), email: z.boolean(),
  events: z.array(z.enum(["new_lead", "lead_change", "guide_change", "form_submission"])).max(4),
}).strict();
export const messageInput = z.object({ text: z.string().trim().min(1).max(8000), requestId: z.uuid() }).strict();
export const searchInput = z.object({
  resource: z.string().min(1).max(80), query: z.string().max(500).optional(),
  id: z.string().max(128).optional(), offset: z.number().int().min(0).max(10000).optional(),
  since: z.iso.datetime({ offset: true }).optional(), until: z.iso.datetime({ offset: true }).optional(),
}).strict();
export const actionInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("lead_note"), id: z.string().min(1).max(128), note: z.string().trim().min(1).max(5000) }).strict(),
  z.object({ kind: z.literal("lead_stage"), id: z.string().min(1).max(128), stage: z.string().min(1).max(128) }).strict(),
  z.object({ kind: z.literal("lead_value"), id: z.string().min(1).max(128), value: z.number().finite().min(0).max(100000000).multipleOf(0.01) }).strict(),
  z.object({ kind: z.literal("lead_update"), id: z.string().min(1).max(128), field: z.enum(["name", "email", "phone", "company", "opportunity_name"]), value: z.string().trim().min(1).max(500) }).strict(),
  z.object({ kind: z.literal("contact_note"), id: z.string().min(1).max(128), note: z.string().trim().min(1).max(5000) }).strict(),
  z.object({ kind: z.literal("contact_update"), id: z.string().min(1).max(128), field: z.enum(["name", "email", "phone", "company"]), value: z.string().trim().min(1).max(500) }).strict(),
  z.object({ kind: z.literal("guide_price"), id: z.string().min(1).max(128), priceId: z.string().min(1).max(128), amount: z.number().finite().min(0).max(10000000).multipleOf(0.01) }).strict(),
  z.object({ kind: z.literal("task_completed"), id: z.string().min(1).max(128), completed: z.boolean() }).strict(),
  z.object({ kind: z.literal("notification"), title: z.string().trim().min(1).max(200), body: z.string().trim().min(1).max(2000) }).strict(),
]);
export type AssistantActionInput = z.infer<typeof actionInput>;

const SECRET_KEY = /password|secret|token|credential|cookie|authorization|private.?key|api.?key|clerk.?id|session/i;
// Even JSON/text fields are untrusted. Never send embedded credential keys to the model.
export function safeData(value: unknown, depth = 0): unknown {
  if (depth > 8) return "[profundidad limitada]";
  if (typeof value === "string") {
    if ((value.startsWith("{") || value.startsWith("[")) && value.length < 30000) {
      try { return safeData(JSON.parse(value), depth + 1); } catch { /* ordinary text */ }
    }
    return value.length > 6000 ? `${value.slice(0, 6000)} [texto recortado]` : value;
  }
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.slice(0, 100).map(v => safeData(v, depth + 1));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value)
    .filter(([key]) => !SECRET_KEY.test(key)).map(([key, v]) => [key, safeData(v, depth + 1)]));
  return value;
}
export function boundedResult(value: unknown) {
  const clean = safeData(value);
  const text = JSON.stringify(clean);
  return text.length <= 24000 ? clean : { truncated: true, message: "Resultado recortado: consulta un ID concreto o pagina con offset.", preview: text.slice(0, 23000) };
}
