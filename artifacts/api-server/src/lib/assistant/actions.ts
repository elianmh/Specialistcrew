import { randomUUID } from "node:crypto";
import { pool } from "@workspace/db";
import { z } from "zod/v4";
import { actionInput, AssistantError, need, owner, type AssistantUser, type AssistantActionInput } from "./security";
import { requireCrmGrant } from "../agent-permissions";

type SQL = {query: (text: string, values?: any[]) => Promise<{rows: any[]}>};
type Change = { field: string; before: string; after: string };
type Preview = { label: string; description: string; changes: Change[] };
const str = (value: unknown) => value === null || value === undefined ? "(vacío)" : typeof value === "object" ? JSON.stringify(value) : String(value);
export const actionPermission = (kind: string) => kind.startsWith("lead_") || kind === "guide_price" ? "leads" : kind.startsWith("contact_") ? "contacts" : kind === "task_completed" ? "clients" : "self";
function authorize(user: AssistantUser, kind: string) {
  need(user, actionPermission(kind));
  if (kind === "guide_price" && !owner(user)) throw new AssistantError(403, "Solo el propietario puede cambiar precios.");
}

export function actionDto(row: Record<string, any>) {
  return {
    id: row.id, kind: row.kind, ...row.preview,
    status: row.status === "PENDING" && new Date(row.expires_at).getTime() <= Date.now() ? "EXPIRED" : row.status,
    expiresAt: new Date(row.expires_at).toISOString(), result: row.result,
    createdAt: new Date(row.created_at).toISOString(),
  };
}
async function getTarget(sql: SQL, input: AssistantActionInput, lock = false) {
  if (input.kind === "notification") return null;
  const table = input.kind.startsWith("lead_") ? "leads" : input.kind.startsWith("contact_") ? "contacts" : input.kind === "guide_price" ? "call_guides" : "tasks";
  const columns = table === "leads" ? "id,name,email,phone,company,opportunity_name,notes,stage,value" : table === "contacts" ? "id,name,email,phone,company,notes" : table === "call_guides" ? "id,title,price_options,revision,archived" : "id,title,completed";
  const result = await sql.query(`SELECT ${columns} FROM ${table} WHERE id=$1${lock ? " FOR UPDATE" : ""}`, [input.id]);
  if (!result.rows[0]) throw new AssistantError(404, "El registro ya no existe.");
  return result.rows[0];
}

export async function proposeAction(user: AssistantUser, conversationId: string, raw: unknown, sql: SQL = pool) {
  const input = actionInput.parse(raw);
  authorize(user, input.kind);
  const row = await getTarget(sql, input);
  let expected: Record<string, unknown> = {};
  const preview: Preview = { label: "", description: "", changes: [] };
  if (input.kind === "notification") {
    preview.label = "Enviarme una notificación";
    preview.description = `Se registrará en tu CRM y se pondrá en cola para ${user.email} si tienes el correo activado.`;
    preview.changes = [{ field: input.title, before: "(sin enviar)", after: input.body }];
  } else if (input.kind === "guide_price") {
    if (row.archived) throw new AssistantError(409, "La guía está archivada.");
    const price = row.price_options.find((p: any) => p.id === input.priceId);
    if (!price) throw new AssistantError(404, "La opción de precio no existe en la guía.");
    expected = { revision: row.revision, amount: price.amount };
    preview.label = "Modificar precio de una guía";
    preview.description = `${row.title} · ${price.label}. No cambia llamadas anteriores ni emite facturas.`;
    preview.changes = [{ field: `${price.currency} · ${price.cadence}`, before: str(price.amount), after: str(input.amount) }];
  } else {
    const field = input.kind === "lead_note" || input.kind === "contact_note" ? "notes" :
      input.kind === "lead_stage" ? "stage" : input.kind === "lead_value" ? "value" :
      input.kind === "contact_update" || input.kind === "lead_update" ? input.field : "completed";
    let after: unknown;
    if (input.kind === "lead_note" || input.kind === "contact_note") after = [row.notes, input.note].filter(Boolean).join("\n");
    else if (input.kind === "lead_stage") {
      const stages = await sql.query("SELECT id FROM pipeline_stages WHERE id=$1", [input.stage]);
      if (!["NEW", "CONTACTED", "QUALIFIED", "WON", "LOST"].includes(input.stage) && !stages.rows.length)
        throw new AssistantError(400, "La etapa indicada no existe.");
      after = input.stage;
    } else if (input.kind === "lead_value") after = input.value.toFixed(2);
    else if (input.kind === "contact_update" || input.kind === "lead_update") {
      if (input.field === "email" && !z.email().safeParse(input.value).success) throw new AssistantError(400, "El email no es válido.");
      after = input.value;
    } else after = input.completed;
    expected = { [field]: row[field], after, field };
    preview.label = input.kind.endsWith("_note") ? "Añadir nota interna" : input.kind === "task_completed" ? "Actualizar tarea" : "Actualizar registro";
    preview.description = `${row.name ?? row.title} · ID ${row.id}`;
    preview.changes = [{ field, before: str(row[field]), after: str(after) }];
  }
  const inserted = await sql.query(
    `INSERT INTO assistant_actions(id,conversation_id,user_id,kind,permission,payload,expected,preview,expires_at)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,now()+interval '15 minutes') RETURNING *`,
    [randomUUID(), conversationId, user.id, input.kind, actionPermission(input.kind), input, expected, preview]);
  return actionDto(inserted.rows[0]);
}

export async function confirmAction(user: AssistantUser, id: string) {
  const c = await pool.connect();
  let owned = false;
  try {
    await c.query("BEGIN");
    const result = await c.query("SELECT * FROM assistant_actions WHERE id=$1 AND user_id=$2 FOR UPDATE", [id, user.id]);
    const action = result.rows[0];
    if (!action) throw new AssistantError(404, "Acción no encontrada.");
    owned = true;
    authorize(user, action.kind);
    if (action.status === "APPLIED") { await c.query("COMMIT"); return actionDto(action); }
    if (action.external_credential_id) {
      const key = (await c.query(`SELECT k.*,t.role AS target_role,t.active AS target_active,t.permissions AS target_permissions,
        cr.role AS creator_role,cr.active AS creator_active,cr.permissions AS creator_permissions,b.user_id AS bound_user_id
        FROM agent_credentials k JOIN users t ON t.id=k.target_user_id JOIN users cr ON cr.id=k.creator_id
        JOIN business_card b ON b.id=k.card_id WHERE k.id=$1 FOR SHARE OF k,t,cr,b`, [action.external_credential_id])).rows[0];
      if (!owner(user) || !key || key.crm_approver_id !== user.id || key.revoked_at ||
          new Date(key.expires_at).getTime() <= Date.now() || key.permission_version !== action.external_permission_version)
        throw new AssistantError(409, "La clave o sus permisos cambiaron. Solicita una propuesta nueva.");
      const parse = (p: unknown) => typeof p === "string" ? JSON.parse(p) : p;
      const approver = (await c.query("SELECT role,active,permissions FROM users WHERE id=$1 FOR SHARE", [user.id])).rows[0];
      if (!approver || !owner({ ...user, ...approver, permissions: parse(approver.permissions) }))
        throw new AssistantError(403, "El propietario ya no tiene autorización para confirmar.");
      const target = { id: key.target_user_id, role: key.target_role, active: key.target_active, permissions: parse(key.target_permissions) } as AssistantUser;
      const creator = { id: key.creator_id, role: key.creator_role, active: key.creator_active, permissions: parse(key.creator_permissions) } as AssistantUser;
      if (!target.active || target.role !== "ADMIN" || !creator.active || creator.role !== "ADMIN" ||
        !(owner(target) || target.permissions.includes("card")) || !(owner(creator) || creator.permissions.includes("card")) ||
        (!owner(creator) && creator.id !== target.id) || key.bound_user_id !== target.id)
        throw new AssistantError(409, "La autorización del perfil ya no está activa.");
      requireCrmGrant(key.crm_permissions, target, action.kind, "propose");
    }
    if (action.status !== "PENDING") throw new AssistantError(409, "La acción ya no está pendiente.");
    if (new Date(action.expires_at).getTime() <= Date.now()) throw new AssistantError(410, "La propuesta venció. Pide una nueva para revisar los valores actuales.");
    const input = actionInput.parse(action.payload);
    const row = await getTarget(c, input, true);
    const expected = action.expected;
    if (input.kind === "notification") {
      const pref = (await c.query("SELECT * FROM assistant_preferences WHERE user_id=$1", [user.id])).rows[0];
      if (!pref || (!pref.in_app && !pref.email)) throw new AssistantError(400, "Activa al menos un canal de notificaciones.");
      await c.query(
        `INSERT INTO assistant_notifications(id,user_id,event_key,permission,title,body,url,read_at,email_status)
         VALUES($1,$2,$3,'self',$4,$5,'/admin#assistant',$6,$7) ON CONFLICT(user_id,event_key) DO NOTHING`,
        [randomUUID(), user.id, `manual:${action.id}`, input.title, input.body, pref.in_app ? null : new Date(), pref.email ? "PENDING" : "DISABLED"]);
    } else if (input.kind === "guide_price") {
      if (row.archived || row.revision !== expected.revision) throw new AssistantError(409, "La guía cambió. Pide una propuesta nueva para no sobrescribir precios.");
      const prices = row.price_options.map((p: any) => p.id === input.priceId ? { ...p, amount: input.amount } : p);
      await c.query("UPDATE call_guides SET price_options=$1,revision=revision+1,updated_at=now() WHERE id=$2", [JSON.stringify(prices), input.id]);
    } else {
      const field = expected.field as string;
      if (JSON.stringify(row[field]) !== JSON.stringify(expected[field])) throw new AssistantError(409, "El dato cambió desde la propuesta. Pide una nueva para no sobrescribir cambios.");
      const table = input.kind.startsWith("lead_") ? "leads" : input.kind.startsWith("contact_") ? "contacts" : "tasks";
      // field was prepared by this module; never interpolate a model-provided field unchecked.
      if (!["notes","stage","value","name","email","phone","company","opportunity_name","completed"].includes(field)) throw new AssistantError(400, "Campo no permitido.");
      if (input.kind === "lead_stage" && !["NEW","CONTACTED","QUALIFIED","WON","LOST"].includes(input.stage) &&
        !(await c.query("SELECT id FROM pipeline_stages WHERE id=$1 FOR SHARE", [input.stage])).rows.length)
        throw new AssistantError(409, "La etapa ya no existe. Solicita una propuesta nueva.");
      await c.query(`UPDATE ${table} SET "${field}"=$1${table !== "tasks" ? ",updated_at=now()" : ""} WHERE id=$2`, [expected.after, input.id]);
      if (table === "leads") {
        await c.query(
          `INSERT INTO lead_activities(id,lead_id,event,field,old_value,new_value,actor_id,actor_name)
           VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
          [randomUUID(), input.id, field === "stage" ? "stage_changed" : field === "notes" ? "note_added" : "field_updated", field, row[field] === null ? null : str(row[field]), str(expected.after), user.id, user.name]);
      }
    }
    await c.query(
      `INSERT INTO admin_audit_logs(id,actor_id,actor_name,actor_email,action,method,path,details)
       VALUES($1,$2,$3,$4,'assistant_action_confirmed','POST',$5,$6)`,
      [randomUUID(), user.id, user.name, user.email, `/api/admin/assistant/actions/${id}/confirm`,
        JSON.stringify({ kind: input.kind, targetId: "id" in input ? input.id : user.id, changes: action.preview.changes })]);
    const text = input.kind === "notification" ? "Notificación registrada. El correo está en cola si está activado; todavía no se confirma su entrega." : "Cambio aplicado y registrado.";
    const saved = (await c.query("UPDATE assistant_actions SET status='APPLIED',result=$1 WHERE id=$2 RETURNING *", [text, id])).rows[0];
    await c.query("COMMIT");
    return actionDto(saved);
  } catch (error) {
    await c.query("ROLLBACK");
    // Terminal failure is visible; never silently re-apply against new data.
    if (owned && error instanceof AssistantError && error.status === 409)
      await pool.query("UPDATE assistant_actions SET status='FAILED',result=$1 WHERE id=$2 AND user_id=$3 AND status='PENDING'", [error.message, id, user.id]);
    throw error;
  } finally { c.release(); }
}
