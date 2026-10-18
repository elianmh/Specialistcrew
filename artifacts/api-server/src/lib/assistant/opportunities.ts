import { randomUUID } from "node:crypto";
import { z } from "zod/v4";
import { pool } from "@workspace/db";
import { AssistantError, need, type AssistantUser } from "./security";

export const anchorInput = z.object({ leadId: z.string().min(1).max(128).nullable() }).strict();
const noteInput = z.object({ leadId: z.string().min(1).max(128), text: z.string().trim().min(1).max(8000), requestId: z.uuid() }).strict();
export const opportunityDto = (r: Record<string, any>) => ({ id: r.id, name: r.name, company: r.company ?? null, opportunityName: r.opportunity_name ?? null });
export const callNoteDto = (r: Record<string, any>) => ({ id: r.id, leadId: r.lead_id, text: r.body, actorName: r.actor_name, createdAt: new Date(r.created_at).toISOString() });

export async function anchorOpportunity(user: AssistantUser, id: string, raw: unknown) {
  need(user, "leads");
  const { leadId } = anchorInput.parse(raw);
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const conversation = (await c.query("SELECT * FROM assistant_conversations WHERE id=$1 AND user_id=$2 AND archived=false FOR UPDATE", [id, user.id])).rows[0];
    if (!conversation) throw new AssistantError(404, "Conversación no encontrada.");
    if (conversation.busy_until && new Date(conversation.busy_until).getTime() > Date.now()) throw new AssistantError(409, "Espera a que termine la respuesta antes de cambiar la oportunidad.");
    if (leadId && !(await c.query("SELECT id FROM leads WHERE id=$1 FOR KEY SHARE", [leadId])).rows.length) throw new AssistantError(404, "La oportunidad ya no existe.");
    await c.query("UPDATE assistant_conversations SET lead_id=$1,updated_at=now() WHERE id=$2 AND user_id=$3", [leadId, id, user.id]);
    await c.query("COMMIT");
  } catch (error) { await c.query("ROLLBACK"); throw error; } finally { c.release(); }
}
export async function saveCallNote(user: AssistantUser, conversationId: string, raw: unknown) {
  need(user, "leads");
  const input = noteInput.parse(raw);
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const conv = (await c.query("SELECT * FROM assistant_conversations WHERE id=$1 AND user_id=$2 AND archived=false FOR UPDATE", [conversationId, user.id])).rows[0];
    if (!conv) throw new AssistantError(404, "Conversación no encontrada.");
    const prior = (await c.query("SELECT * FROM assistant_call_notes WHERE conversation_id=$1 AND request_id=$2 AND user_id=$3", [conversationId, input.requestId, user.id])).rows[0];
    if (prior) {
      if (prior.lead_id !== input.leadId || prior.body !== input.text) throw new AssistantError(409, "Este intento ya se usó para otra nota.");
      await c.query("COMMIT"); return callNoteDto(prior);
    }
    if (conv.lead_id !== input.leadId) throw new AssistantError(409, "La oportunidad anclada cambió. Revisa el destino antes de guardar.");
    if (conv.busy_until && new Date(conv.busy_until).getTime() > Date.now()) throw new AssistantError(409, "Espera a que termine la respuesta antes de guardar la nota.");
    const lead = (await c.query("SELECT id,notes FROM leads WHERE id=$1 FOR UPDATE", [input.leadId])).rows[0];
    if (!lead) throw new AssistantError(404, "La oportunidad ya no existe.");
    const id = randomUUID();
    const inserted = (await c.query(
      "INSERT INTO assistant_call_notes(id,conversation_id,user_id,lead_id,request_id,body,actor_name) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *",
      [id, conversationId, user.id, input.leadId, input.requestId, input.text, user.name])).rows[0];
    const append = `[Nota de llamada · ${new Date(inserted.created_at).toISOString()} · ${user.name || "Equipo"}]\n${input.text}`;
    await c.query("UPDATE leads SET notes=$1,updated_at=now() WHERE id=$2", [[lead.notes, append].filter(Boolean).join("\n\n"), input.leadId]);
    await c.query(
      "INSERT INTO lead_activities(id,lead_id,event,field,old_value,new_value,actor_id,actor_name) VALUES($1,$2,'note_added','Call notes',NULL,$3,$4,$5)",
      [randomUUID(), input.leadId, input.text, user.id, user.name]);
    await c.query("UPDATE assistant_conversations SET updated_at=now() WHERE id=$1", [conversationId]);
    await c.query("COMMIT");
    return callNoteDto(inserted);
  } catch (error) { await c.query("ROLLBACK"); throw error; } finally { c.release(); }
}
