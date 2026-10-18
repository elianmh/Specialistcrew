import { randomUUID } from "node:crypto";
import { z } from "zod/v4";
import { pool } from "@workspace/db";
import { AssistantError, need, type AssistantUser } from "./security";

const targetFields = {
  leadId: z.string().trim().min(1).max(128).nullish(),
  contactId: z.string().trim().min(1).max(128).nullish(),
};
export const anchorInput = z.object(targetFields).strict().refine(v => !(v.leadId && v.contactId), "Selecciona una oportunidad o un contacto, no ambos.");
const noteInput = z.object({ ...targetFields, text: z.string().trim().min(1).max(8000), requestId: z.uuid() }).strict()
  .refine(v => Number(Boolean(v.leadId)) + Number(Boolean(v.contactId)) === 1, "Selecciona el destino de la nota.");
export const opportunityDto = (r: Record<string, any>) => ({ id: r.id, name: r.name, company: r.company ?? null, opportunityName: r.opportunity_name ?? null });
export const contactTargetDto = (r: Record<string, any>) => ({ id: r.id, kind: "contact" as const, name: r.name, company: r.company ?? null, phone: r.phone ?? null, email: r.email ?? null, opportunityName: null });
export const callNoteDto = (r: Record<string, any>) => ({ id: r.id, leadId: r.lead_id ?? null, contactId: r.contact_id ?? null, targetName: r.target_name ?? null, text: r.body, actorName: r.actor_name, createdAt: new Date(r.created_at).toISOString() });

export async function anchorOpportunity(user: AssistantUser, id: string, raw: unknown) {
  const input = anchorInput.parse(raw);
  const leadId = input.leadId ?? null, contactId = input.contactId ?? null;
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const conversation = (await c.query("SELECT * FROM assistant_conversations WHERE id=$1 AND user_id=$2 AND archived=false FOR UPDATE", [id, user.id])).rows[0];
    if (!conversation) throw new AssistantError(404, "Conversación no encontrada.");
    need(user, contactId ? "contacts" : leadId ? "leads" : conversation.contact_id ? "contacts" : conversation.lead_id ? "leads" : "self");
    if (conversation.busy_until && new Date(conversation.busy_until).getTime() > Date.now()) throw new AssistantError(409, "Espera a que termine la respuesta antes de cambiar la oportunidad.");
    if (leadId && !(await c.query("SELECT id FROM leads WHERE id=$1 FOR KEY SHARE", [leadId])).rows.length) throw new AssistantError(404, "La oportunidad ya no existe.");
    if (contactId && !(await c.query("SELECT id FROM contacts WHERE id=$1 FOR KEY SHARE", [contactId])).rows.length) throw new AssistantError(404, "El contacto ya no existe.");
    await c.query("UPDATE assistant_conversations SET lead_id=$1,contact_id=$2,updated_at=now() WHERE id=$3 AND user_id=$4", [leadId, contactId, id, user.id]);
    await c.query("COMMIT");
  } catch (error) { await c.query("ROLLBACK"); throw error; } finally { c.release(); }
}
export async function saveCallNote(user: AssistantUser, conversationId: string, raw: unknown) {
  const input = noteInput.parse(raw);
  const isContact = Boolean(input.contactId);
  need(user, isContact ? "contacts" : "leads");
  const leadId = input.leadId ?? null, contactId = input.contactId ?? null;
  // Both table and id are selected exclusively from validated server-owned choices.
  const table = isContact ? "contacts" : "leads", targetId = isContact ? contactId! : leadId!;
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const conv = (await c.query("SELECT * FROM assistant_conversations WHERE id=$1 AND user_id=$2 AND archived=false FOR UPDATE", [conversationId, user.id])).rows[0];
    if (!conv) throw new AssistantError(404, "Conversación no encontrada.");
    const prior = (await c.query("SELECT * FROM assistant_call_notes WHERE conversation_id=$1 AND request_id=$2 AND user_id=$3", [conversationId, input.requestId, user.id])).rows[0];
    if (prior) {
      if (prior.lead_id !== leadId || prior.contact_id !== contactId || prior.body !== input.text) throw new AssistantError(409, "Este intento ya se usó para otra nota.");
      const name = (await c.query(`SELECT name FROM ${table} WHERE id=$1`, [targetId])).rows[0]?.name;
      await c.query("COMMIT"); return callNoteDto({ ...prior, target_name: name });
    }
    if (conv.lead_id !== leadId || conv.contact_id !== contactId) throw new AssistantError(409, "El registro vinculado cambió. Revisa el destino antes de guardar.");
    if (conv.busy_until && new Date(conv.busy_until).getTime() > Date.now()) throw new AssistantError(409, "Espera a que termine la respuesta antes de guardar la nota.");
    const target = (await c.query(`SELECT id,name,notes FROM ${table} WHERE id=$1 FOR UPDATE`, [targetId])).rows[0];
    if (!target) throw new AssistantError(404, "El registro vinculado ya no existe.");
    const id = randomUUID();
    const inserted = (await c.query(
      "INSERT INTO assistant_call_notes(id,conversation_id,user_id,lead_id,contact_id,request_id,body,actor_name) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *",
      [id, conversationId, user.id, leadId, contactId, input.requestId, input.text, user.name])).rows[0];
    const append = `[Nota de llamada · ${new Date(inserted.created_at).toISOString()} · ${user.name || "Equipo"}]\n${input.text}`;
    await c.query(`UPDATE ${table} SET notes=$1,updated_at=now() WHERE id=$2`, [[target.notes, append].filter(Boolean).join("\n\n"), targetId]);
    if (!isContact) await c.query(
      "INSERT INTO lead_activities(id,lead_id,event,field,old_value,new_value,actor_id,actor_name) VALUES($1,$2,'note_added','Call notes',NULL,$3,$4,$5)",
      [randomUUID(), leadId, input.text, user.id, user.name]);
    await c.query("UPDATE assistant_conversations SET updated_at=now() WHERE id=$1", [conversationId]);
    await c.query("COMMIT");
    return callNoteDto({ ...inserted, target_name: target.name });
  } catch (error) { await c.query("ROLLBACK"); throw error; } finally { c.release(); }
}
