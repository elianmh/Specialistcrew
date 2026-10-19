import { randomUUID } from "node:crypto";
import { pool } from "@workspace/db";
import { z } from "zod/v4";
import { withAgentKey } from "./agent-access";
import { ensureAgentAccessStore } from "./agent-access-store";
import { AGENT_SECTIONS, requireCrmGrant } from "./agent-permissions";
import { actionDto, confirmAction, proposeAction } from "./assistant/actions";
import { searchRecords } from "./assistant/resources";
import { ensureAssistantStore } from "./assistant/store";
import { actionInput, searchInput, AssistantError, owner, boundedResult, type AssistantUser } from "./assistant/security";

const actor = (k: Record<string, any>, which: "target" | "approver"): AssistantUser => ({
  id: which === "target" ? k.target_user_id : k.crm_approver_id,
  role: k[`${which}_role`], active: k[`${which}_active`],
  permissions: typeof k[`${which}_permissions`] === "string" ? JSON.parse(k[`${which}_permissions`]) : k[`${which}_permissions`],
  name: k[`${which}_name`], email: k[`${which}_email`],
});
const ready = async () => { await ensureAgentAccessStore(); await ensureAssistantStore(); };
const requireOwner = (u: AssistantUser) => { if (!owner(u)) throw new AssistantError(403, "Solo el propietario puede revisar propuestas de agentes."); };

export async function searchAgentCrm(token: string, raw: unknown) {
  await ready();
  const args = searchInput.parse(raw);
  return withAgentKey(token, "crm", async (c, k) => {
    const user = actor(k, "target");
    requireCrmGrant(k.crm_permissions, user, args.resource, "read");
    // Private resources are always scoped to the assigned employee, never the whole team.
    if (args.resource === "assistant") {
      const records = args.id
        ? (await c.query(`SELECT m.id,m.role,m.body,m.created_at FROM assistant_messages m
            JOIN assistant_conversations t ON t.id=m.conversation_id WHERE t.user_id=$1 AND t.id=$2
            ORDER BY m.created_at,m.id LIMIT 20 OFFSET $3`, [user.id, args.id, args.offset ?? 0])).rows
        : (await c.query("SELECT id,title,created_at,updated_at FROM assistant_conversations WHERE user_id=$1 AND archived=false ORDER BY updated_at DESC,id LIMIT 20 OFFSET $2", [user.id, args.offset ?? 0])).rows;
      return { data: boundedResult({ records, nextOffset: (args.offset ?? 0) + 20 }) };
    }
    if (args.resource === "notifications") {
      const records = (await c.query(`SELECT id,title,body,url,read_at,created_at FROM assistant_notifications
        WHERE user_id=$1 ORDER BY created_at DESC,id LIMIT 20 OFFSET $2`, [user.id, args.offset ?? 0])).rows;
      return { data: boundedResult({ records, nextOffset: (args.offset ?? 0) + 20 }) };
    }
    if (args.resource === "analytics") {
      return { data: (await c.query(`SELECT (SELECT count(*)::int FROM visitor_sessions) AS sessions,
        (SELECT count(*)::int FROM visitor_events) AS events`)).rows[0] };
    }
    return searchRecords(user, args, c);
  });
}
export async function proposeAgentCrm(token: string, raw: unknown) {
  await ready();
  const input = actionInput.parse(raw);
  return withAgentKey(token, "crm", async (c, k) => {
    requireCrmGrant(k.crm_permissions, actor(k, "target"), input.kind, "propose");
    const approver = actor(k, "approver");
    // A dedicated, owner-private conversation exposes proposals in the assistant too.
    // Never allow a bearer credential to confirm its own action.
    const title = `Propuestas API · ${k.label}`;
    let thread = (await c.query("SELECT id FROM assistant_conversations WHERE user_id=$1 AND title=$2 AND archived=false ORDER BY created_at,id LIMIT 1", [approver.id, title])).rows[0];
    if (!thread) thread = (await c.query("INSERT INTO assistant_conversations(id,user_id,title) VALUES($1,$2,$3) RETURNING id", [randomUUID(), approver.id, title])).rows[0];
    const action = await proposeAction(approver, thread.id, input, c);
    await c.query("UPDATE assistant_actions SET external_credential_id=$2,external_permission_version=$3 WHERE id=$1", [action.id, k.id, k.permission_version]);
    // One alert per proposal, owner only. Mail follows the owner's opt-in preference.
    const prefs = (await c.query("SELECT in_app,email FROM assistant_preferences WHERE user_id=$1", [approver.id])).rows[0];
    await c.query(`INSERT INTO assistant_notifications(id,user_id,event_key,permission,title,body,url,read_at,email_status)
      VALUES($1,$2,$3,'self',$4,$5,'/admin#card',$6,$7) ON CONFLICT(user_id,event_key) DO NOTHING`,
      [randomUUID(), approver.id, `agent-proposal:${action.id}`, "Cambio de agente pendiente de aprobación",
        `${k.label} · ${k.target_name ?? k.target_email}: ${action.label}. Revisa los valores en Mi Tarjeta Digital → API y agentes. No se aplicó ningún cambio.`,
        prefs?.in_app === false ? new Date() : null, prefs?.email === true ? "PENDING" : "DISABLED"]);
    return { ...action, credentialLabel: k.label, targetName: k.target_name ?? k.target_email };
  });
}
export async function getAgentCrmProposal(token: string, id: string) {
  await ready();
  z.string().min(1).max(128).parse(id);
  return withAgentKey(token, "crm", async (c, k) => {
    const a = (await c.query("SELECT * FROM assistant_actions WHERE id=$1 AND external_credential_id=$2", [id, k.id])).rows[0];
    if (!a) throw new AssistantError(404, "Propuesta no encontrada.");
    requireCrmGrant(k.crm_permissions, actor(k, "target"), a.kind, "propose");
    return { ...actionDto(a), credentialLabel: k.label, targetName: k.target_name ?? k.target_email };
  });
}
export async function getAgentProposals(u: AssistantUser) {
  requireOwner(u); await ready();
  return (await pool.query(`SELECT a.*,k.label AS credential_label,coalesce(t.name,t.email) AS target_name
    FROM assistant_actions a JOIN agent_credentials k ON k.id=a.external_credential_id JOIN users t ON t.id=k.target_user_id
    WHERE a.user_id=$1 ORDER BY (a.status='PENDING' AND a.expires_at>now()) DESC,a.created_at DESC,a.id LIMIT 100`, [u.id])).rows
    .map(r => ({ ...actionDto(r), credentialLabel: r.credential_label, targetName: r.target_name }));
}
export async function reviewAgentProposal(u: AssistantUser, id: string, decision: unknown) {
  requireOwner(u); await ready();
  const d = z.enum(["confirm", "cancel"]).parse(decision);
  const row = (await pool.query("SELECT * FROM assistant_actions WHERE id=$1 AND user_id=$2 AND external_credential_id IS NOT NULL", [id, u.id])).rows[0];
  if (!row) throw new AssistantError(404, "Propuesta no encontrada.");
  if (d === "confirm") return confirmAction(u, id);
  const saved = (await pool.query(`UPDATE assistant_actions SET status='CANCELLED',result='Cancelada por el propietario, sin aplicar cambios.'
    WHERE id=$1 AND user_id=$2 AND status='PENDING' RETURNING *`, [id, u.id])).rows[0];
  if (!saved) throw new AssistantError(409, "La propuesta ya no está pendiente.");
  return actionDto(saved);
}
export const crmOpenApi = () => ({
  sections: AGENT_SECTIONS,
  actionSchema: z.toJSONSchema(actionInput, { io: "input" }),
});
