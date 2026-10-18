import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { pool } from "@workspace/db";
import { ensureAssistantStore } from "./store";
import { permits, safeData, actionInput, type AssistantUser } from "./security";
import { RESOURCES, searchRecords } from "./resources";
import { proposeAction, confirmAction } from "./actions";
import { getThread } from "./chat";
import { collectNotifications, getPreferences, dispatchAssistantEmails } from "./notifications";
import { anchorOpportunity, saveCallNote } from "./opportunities";
import { STARTER_GUIDES } from "./starter-guides";

test("permission checks are explicit and secret-shaped JSON never enters model context", () => {
  const base: AssistantUser = { id: "test", email: "test@example.com", name: "Test", role: "ADMIN", active: true, permissions: ["leads"] };
  assert.equal(permits(base, "leads"), true);
  assert.equal(permits(base, "invoices"), false);
  assert.equal(permits({ ...base, active: false }, "leads"), false);
  assert.equal(permits({ ...base, role: "USER", permissions: [] }, "leads"), false);
  assert.deepEqual(safeData({ name: "Visible", passwordHash: "omit", nested: { api_key: "omit", notes: "Allowed" }, details: '{"token":"omit","amount":100}' }), { name: "Visible", nested: { notes: "Allowed" }, details: { amount: 100 } });
  assert.equal(actionInput.safeParse({ kind: "guide_price", id: "guide", priceId: "price", amount: -1 }).success, false);
  assert.equal(actionInput.safeParse({ kind: "notification", title: "Test", body: "Test", recipient: "other@example.com" }).success, false);
  assert.equal(actionInput.safeParse({ kind: "delete_user", id: "user" }).success, false);
});

test("real storage: private history, scoped reads, explicit confirmations, stale guards, snapshots and alert outbox", { skip: process.env.NODE_ENV === "production" }, async () => {
  await ensureAssistantStore();
  const owner: AssistantUser = { id: randomUUID(), name: "TEST Assistant Owner", email: `assistant-test-${randomUUID()}@example.com`, role: "ADMIN", active: true, permissions: [] };
  const agent: AssistantUser = { ...owner, id: randomUUID(), name: "TEST Assistant Agent", email: `assistant-agent-${randomUUID()}@example.com`, permissions: ["leads"] };
  const leadId = randomUUID(), conversationId = randomUUID(), guideId = randomUUID(), callId = randomUUID();
  let activityIds: string[] = [];
  try {
    await pool.query("INSERT INTO users(id,name,email,role,permissions,last_signin_notified_at) VALUES($1,$2,$3,'ADMIN',$4,now()),($5,$6,$7,'ADMIN',$8,now())",
      [owner.id, owner.name, owner.email, "[]", agent.id, agent.name, agent.email, '["leads"]']);
    await getPreferences(owner); await getPreferences(agent);
    // Baseline before the synthetic events; no customer data is touched.
    await pool.query("INSERT INTO leads(id,name,notes) VALUES($1,'TEST Assistant Fixture','Original note')", [leadId]);
    await pool.query("INSERT INTO assistant_conversations(id,user_id,title) VALUES($1,$2,'TEST private conversation')", [conversationId, owner.id]);
    await pool.query("INSERT INTO assistant_messages(id,conversation_id,role,body,metadata) VALUES($1,$2,'assistant','PRIVATE BILLING CONTEXT',$3)", [randomUUID(), conversationId, { permissions: ["invoices"], sources: [{ label: "Billing", url: "/admin#invoices" }] }]);
    await assert.rejects(getThread(agent, conversationId), { status: 404 });
    const filtered = await getThread({ ...owner, permissions: ["leads"] }, conversationId);
    assert.equal(filtered.messages[0].sources.length, 0);
    assert.doesNotMatch(filtered.messages[0].body, /PRIVATE BILLING/);
    await assert.rejects(searchRecords(agent, { resource: "invoices" }), { status: 403 });
    for (const resource of Object.values(RESOURCES)) {
      const columns = (await pool.query("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1", [resource.table])).rows.map(r => r.column_name);
      assert.ok(columns.length, `Resource table exists: ${resource.table}`);
      assert.deepEqual(resource.columns.filter(c => !columns.includes(c)), [], `Resource columns exist: ${resource.table}`);
    }
    const dated = await searchRecords(owner, { resource: "leads", id: leadId, since: new Date(Date.now() - 60000).toISOString() });
    assert.equal((dated.data as { totalMatches: number }).totalMatches, 1);
    const future = await searchRecords(owner, { resource: "leads", id: leadId, since: new Date(Date.now() + 60000).toISOString() });
    assert.equal((future.data as { totalMatches: number }).totalMatches, 0);
    const price = { id: "price", label: "TEST Monthly", amount: 100, currency: "USD", cadence: "monthly", notes: "" };
    const guide = { id: guideId, title: "TEST Assistant Guide", service: "TEST", description: "", steps: [{ id: "step", title: "Inicio", instructions: "", questions: [] }], priceOptions: [price], archived: false, revision: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    await pool.query("INSERT INTO call_guides(id,title,service,steps,price_options) VALUES($1,$2,'TEST',$3,$4)", [guideId, guide.title, JSON.stringify(guide.steps), JSON.stringify(guide.priceOptions)]);
    await pool.query("INSERT INTO call_sessions(id,lead_id,guide_id,snapshot,data) VALUES($1,$2,$3,$4,$5)", [callId, leadId, guideId, guide, { notes: "TEST snapshot" }]);
    const proposed = await proposeAction(owner, conversationId, { kind: "lead_note", id: leadId, note: "Confirmed test note" });
    assert.equal((await pool.query("SELECT notes FROM leads WHERE id=$1", [leadId])).rows[0].notes, "Original note");
    await assert.rejects(confirmAction(agent, proposed.id), { status: 404 });
    assert.equal((await confirmAction(owner, proposed.id)).status, "APPLIED");
    assert.equal((await confirmAction(owner, proposed.id)).status, "APPLIED");
    assert.equal((await pool.query("SELECT notes FROM leads WHERE id=$1", [leadId])).rows[0].notes, "Original note\nConfirmed test note");
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM call_guides WHERE id=ANY($1::text[])", [STARTER_GUIDES.map(g => g.id)])).rows[0].n, 4);
    const beforeLink = (await pool.query("SELECT notes FROM leads WHERE id=$1", [leadId])).rows[0].notes;
    await assert.rejects(anchorOpportunity({ ...owner, permissions: ["contacts"] }, conversationId, { leadId }), { status: 403 });
    await assert.rejects(anchorOpportunity(agent, conversationId, { leadId }), { status: 404 });
    await anchorOpportunity(owner, conversationId, { leadId });
    assert.equal((await getThread(owner, conversationId)).opportunity?.id, leadId);
    assert.equal((await pool.query("SELECT notes FROM leads WHERE id=$1", [leadId])).rows[0].notes, beforeLink);
    const note = { leadId, text: "Resumen revisado de la llamada. Próximo paso: preparar alcance.", requestId: randomUUID() };
    await assert.rejects(saveCallNote(agent, conversationId, note), { status: 404 });
    await assert.rejects(saveCallNote(owner, conversationId, { ...note, leadId: randomUUID() }), { status: 409 });
    const [savedNote, retriedNote] = await Promise.all([saveCallNote(owner, conversationId, note), saveCallNote(owner, conversationId, note)]);
    assert.equal(savedNote.id, retriedNote.id);
    const afterCallNote = (await pool.query("SELECT notes FROM leads WHERE id=$1", [leadId])).rows[0].notes;
    assert.equal(afterCallNote.split(note.text).length - 1, 1);
    assert.ok(afterCallNote.startsWith(beforeLink));
    assert.equal((await getThread(owner, conversationId)).callNotes[0].text, note.text);
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM lead_activities WHERE lead_id=$1 AND field='Call notes' AND actor_id=$2", [leadId, owner.id])).rows[0].n, 1);
    await anchorOpportunity(owner, conversationId, { leadId: null });
    assert.equal((await getThread(owner, conversationId)).opportunity, null);
    await assert.rejects(saveCallNote(owner, conversationId, { ...note, requestId: randomUUID() }), { status: 409 });
    const stale = await proposeAction(owner, conversationId, { kind: "lead_value", id: leadId, value: 300 });
    await pool.query("UPDATE leads SET value='400' WHERE id=$1", [leadId]);
    await assert.rejects(confirmAction(owner, stale.id), { status: 409 });
    assert.equal((await pool.query("SELECT value FROM leads WHERE id=$1", [leadId])).rows[0].value, "400");
    await assert.rejects(proposeAction(agent, conversationId, { kind: "guide_price", id: guideId, priceId: "price", amount: 250 }), { status: 403 });
    const editPrice = await proposeAction(owner, conversationId, { kind: "guide_price", id: guideId, priceId: "price", amount: 150 });
    await confirmAction(owner, editPrice.id);
    assert.equal((await pool.query("SELECT price_options FROM call_guides WHERE id=$1", [guideId])).rows[0].price_options[0].amount, 150);
    assert.equal((await pool.query("SELECT snapshot FROM call_sessions WHERE id=$1", [callId])).rows[0].snapshot.priceOptions[0].amount, 100);
    await collectNotifications(owner, true); await collectNotifications(owner, true);
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM assistant_notifications WHERE user_id=$1 AND event_key=$2", [owner.id, `lead-created:${leadId}`])).rows[0].n, 1);
    const notice = await proposeAction(owner, conversationId, { kind: "notification", title: "TEST self alert", body: "Only my own email." });
    await confirmAction(owner, notice.id);
    const sent: string[] = [];
    await dispatchAssistantEmails(async job => { sent.push(job.recipient); }, 20, owner.id);
    assert.ok(sent.length > 0); assert.ok(sent.every(email => email === owner.email));
    await collectNotifications(agent, true);
    await pool.query("UPDATE users SET permissions='[\"contacts\"]' WHERE id=$1", [agent.id]);
    let leaked = false;
    await dispatchAssistantEmails(async () => { leaked = true; }, 20, agent.id);
    assert.equal(leaked, false);
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM assistant_notifications WHERE user_id=$1 AND email_status='SKIPPED'", [agent.id])).rows[0].n > 0, true);
  } finally {
    activityIds = (await pool.query("SELECT id FROM lead_activities WHERE lead_id=$1", [leadId])).rows.map(r => r.id);
    const eventKeys = [`lead-created:${leadId}`, ...activityIds.map(id => `lead-activity:${id}`)];
    await pool.query("DELETE FROM assistant_notifications WHERE event_key=ANY($1::text[]) OR event_key LIKE $2", [eventKeys, `guide:${guideId}:%`]);
    await pool.query("DELETE FROM lead_activities WHERE lead_id=$1", [leadId]);
    await pool.query("DELETE FROM call_sessions WHERE id=$1", [callId]);
    await pool.query("DELETE FROM call_guides WHERE id=$1", [guideId]);
    await pool.query("DELETE FROM leads WHERE id=$1", [leadId]);
    await pool.query("DELETE FROM admin_audit_logs WHERE actor_id=ANY($1::text[])", [[owner.id, agent.id]]);
    await pool.query("DELETE FROM users WHERE id=ANY($1::text[])", [[owner.id, agent.id]]);
  }
});
test.after(async () => { await pool.end(); });
