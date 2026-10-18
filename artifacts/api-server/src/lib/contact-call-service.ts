import { randomUUID } from "node:crypto";
import { pool } from "@workspace/db";
import { AssistantError, need, type AssistantUser } from "./assistant/security";
import { callStart, guideInput, sessionUpdate, progressError, type GuideInput } from "./call-guide-validation";

export const contactCallDto = (r: Record<string, any>) => ({
  id: r.id, contactId: r.contact_id, guideId: r.guide_id, snapshot: r.snapshot, data: r.data,
  status: r.status, revision: r.revision, actorId: r.actor_id, actorName: r.actor_name,
  createdAt: new Date(r.created_at).toISOString(), updatedAt: new Date(r.updated_at).toISOString(),
});
export async function listContactCalls(user: AssistantUser, contactId: string) {
  need(user, "contacts");
  if (!(await pool.query("SELECT id FROM contacts WHERE id=$1", [contactId])).rows.length) throw new AssistantError(404, "Contacto no encontrado.");
  return (await pool.query("SELECT * FROM contact_call_sessions WHERE contact_id=$1 ORDER BY created_at DESC,id", [contactId])).rows.map(contactCallDto);
}
export async function startContactCall(user: AssistantUser, contactId: string, raw: unknown) {
  need(user, "contacts");
  const { guideId } = callStart.parse(raw);
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    if (!(await c.query("SELECT id FROM contacts WHERE id=$1 FOR KEY SHARE", [contactId])).rows.length) throw new AssistantError(404, "Contacto no encontrado.");
    const g = (await c.query("SELECT * FROM call_guides WHERE id=$1 AND archived=false FOR SHARE", [guideId])).rows[0];
    if (!g) throw new AssistantError(404, "La guía no existe o está archivada.");
    const guide = guideInput.parse({ title: g.title, service: g.service, description: g.description, archived: g.archived, steps: g.steps, priceOptions: g.price_options });
    const snapshot = { ...guide, id: g.id, revision: g.revision, createdAt: new Date(g.created_at).toISOString(), updatedAt: new Date(g.updated_at).toISOString() };
    const data = { answers: {}, stepNotes: {}, selectedPriceIds: [], completedStepIds: [], currentStepId: guide.steps[0]?.id ?? null, notes: "", outcome: "pending", nextFollowUp: null };
    const row = (await c.query(`INSERT INTO contact_call_sessions(id,contact_id,guide_id,snapshot,data,actor_id,actor_name)
      VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`, [randomUUID(), contactId, guideId, JSON.stringify(snapshot), JSON.stringify(data), user.id, user.name])).rows[0];
    await c.query("COMMIT"); return contactCallDto(row);
  } catch (error) { await c.query("ROLLBACK"); throw error; } finally { c.release(); }
}
export async function saveContactCall(user: AssistantUser, contactId: string, id: string, raw: unknown) {
  need(user, "contacts");
  const { revision, status, data } = sessionUpdate.parse(raw);
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const old = (await c.query("SELECT * FROM contact_call_sessions WHERE id=$1 AND contact_id=$2 FOR UPDATE", [id, contactId])).rows[0];
    if (!old) throw new AssistantError(404, "Llamada no encontrada en este contacto.");
    if (old.revision !== revision || old.status !== "DRAFT") throw new AssistantError(409, "La llamada cambió o ya fue completada. Conserva tus respuestas y vuelve a cargarla.");
    const error = progressError(old.snapshot as GuideInput, data, status);
    if (error) throw new AssistantError(400, error);
    const saved = (await c.query(`UPDATE contact_call_sessions SET data=$1,status=$2,revision=revision+1,actor_id=$3,actor_name=$4,updated_at=now()
      WHERE id=$5 AND contact_id=$6 RETURNING *`, [JSON.stringify(data), status, user.id, user.name, id, contactId])).rows[0];
    await c.query("COMMIT"); return contactCallDto(saved);
  } catch (error) { await c.query("ROLLBACK"); throw error; } finally { c.release(); }
}
