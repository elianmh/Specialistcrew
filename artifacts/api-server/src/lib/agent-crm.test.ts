import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import { pool } from "@workspace/db";
import { createAgentCredential, updateAgentPermissions, getAgentAccess, revokeAgentCredential, getAgentCard, updateAgentCard } from "./agent-access";
import { getAgentProposals, searchAgentCrm, proposeAgentCrm, reviewAgentProposal, getAgentCrmProposal } from "./agent-crm";
import { confirmAction } from "./assistant/actions";
import { ensureAssistantStore } from "./assistant/store";
import { ensureAgentAccessStore } from "./agent-access-store";
import agentRouter from "../routes/agent-card";

test("CRM delegation: same-key editable permissions, owner confirmation, scope isolation and stale/revoked proposal safety", { skip: process.env.NODE_ENV === "production" }, async () => {
  await ensureAgentAccessStore(); await ensureAssistantStore();
  const u = (name: string, permissions: string[]) => ({
    id: randomUUID(), name: `TEST CRM API ${name}`, email: `crm-agent-${randomUUID()}@example.com`,
    role: "ADMIN", active: true, permissions,
  });
  const owner = u("owner", []), employee = u("employee", ["card", "leads", "contacts"]), stranger = u("other owner", []);
  const ids = [owner.id, employee.id, stranger.id], leadId = randomUUID(), contactId = randomUUID();
  const originalPrimary = (await pool.query("SELECT id,user_id,name FROM business_card WHERE id='default'")).rows[0];
  let server: ReturnType<ReturnType<typeof express>["listen"]> | undefined;
  const read = [{ section: "leads", read: true, propose: false }];
  const write = [...read.map(p => ({ ...p, propose: true })), { section: "contacts", read: true, propose: true }];
  const edit = (crmPermissions: typeof read) => ({ scopes: ["card:read"], crmPermissions, acknowledgeDirectEdits: false });
  try {
    for (const user of [owner, employee, stranger])
      await pool.query("INSERT INTO users(id,name,email,role,active,permissions,last_signin_notified_at) VALUES($1,$2,$3,'ADMIN',true,$4,now())", [user.id, user.name, user.email, JSON.stringify(user.permissions)]);
    await pool.query("INSERT INTO leads(id,name,notes) VALUES($1,'TEST CRM API lead','Baseline')", [leadId]);
    await pool.query("INSERT INTO contacts(id,name,notes) VALUES($1,'TEST CRM API contact','Contact baseline')", [contactId]);
    const base = { targetUserId: employee.id, label: "TEST scoped CRM", scopes: ["card:read"], expiresInDays: 7, acknowledgeDirectEdits: false };
    const key = await createAgentCredential(employee, base);
    await assert.rejects(searchAgentCrm(key.token, { resource: "leads", id: leadId }), { status: 403 });
    await assert.rejects(createAgentCredential(employee, { ...base, crmPermissions: write }), { status: 403 });
    await assert.rejects(updateAgentPermissions(employee, key.credential.id, edit(write)), { status: 403 });
    await assert.rejects(updateAgentPermissions(owner, key.credential.id, edit([{ section: "invoices", read: true, propose: false }])), { status: 403 });
    await updateAgentPermissions(owner, key.credential.id, edit(read));
    const found = await searchAgentCrm(key.token, { resource: "leads", id: leadId });
    assert.ok(JSON.stringify(found).includes(leadId));
    await assert.rejects(searchAgentCrm(key.token, { resource: "contacts", id: contactId }), { status: 403 });
    await assert.rejects(searchAgentCrm(key.token, { resource: "business_cards" }), { status: 400 });
    await assert.rejects(searchAgentCrm(key.token, { resource: "users" }), { status: 400 });
    await assert.rejects(proposeAgentCrm(key.token, { kind: "lead_note", id: leadId, note: "Forbidden" }), { status: 403 });
    await updateAgentPermissions(owner, key.credential.id, edit(write));
    const pending = await proposeAgentCrm(key.token, { kind: "lead_note", id: leadId, note: "Reviewed note" });
    assert.equal(pending.status, "PENDING");
    assert.equal((await pool.query("SELECT notes FROM leads WHERE id=$1", [leadId])).rows[0].notes, "Baseline");
    assert.equal((await getAgentCrmProposal(key.token, pending.id)).status, "PENDING");
    await assert.rejects(reviewAgentProposal(employee, pending.id, "confirm"), { status: 403 });
    await assert.rejects(reviewAgentProposal(stranger, pending.id, "confirm"), { status: 404 });
    assert.ok((await getAgentProposals(owner)).some(p => p.id === pending.id));
    await reviewAgentProposal(owner, pending.id, "confirm");
    assert.equal((await pool.query("SELECT notes FROM leads WHERE id=$1", [leadId])).rows[0].notes, "Baseline\nReviewed note");
    await reviewAgentProposal(owner, pending.id, "confirm"); // idempotent; no repeated notes
    assert.equal((await pool.query("SELECT notes FROM leads WHERE id=$1", [leadId])).rows[0].notes, "Baseline\nReviewed note");
    const contact = await proposeAgentCrm(key.token, { kind: "contact_update", id: contactId, field: "company", value: "TEST approved company" });
    await reviewAgentProposal(owner, contact.id, "confirm");
    assert.equal((await pool.query("SELECT company FROM contacts WHERE id=$1", [contactId])).rows[0].company, "TEST approved company");
    const stage = await proposeAgentCrm(key.token, { kind: "lead_stage", id: leadId, stage: "QUALIFIED" });
    await reviewAgentProposal(owner, stage.id, "confirm");
    assert.equal((await pool.query("SELECT stage FROM leads WHERE id=$1", [leadId])).rows[0].stage, "QUALIFIED");
    const update = await proposeAgentCrm(key.token, { kind: "lead_update", id: leadId, field: "opportunity_name", value: "TEST revised opportunity" });
    await reviewAgentProposal(owner, update.id, "confirm");
    assert.equal((await pool.query("SELECT opportunity_name FROM leads WHERE id=$1", [leadId])).rows[0].opportunity_name, "TEST revised opportunity");
    const cancelled = await proposeAgentCrm(key.token, { kind: "lead_value", id: leadId, value: 123 });
    await reviewAgentProposal(owner, cancelled.id, "cancel");
    await assert.rejects(reviewAgentProposal(owner, cancelled.id, "confirm"), { status: 409 });
    const conflict = await proposeAgentCrm(key.token, { kind: "lead_note", id: leadId, note: "Must not overwrite" });
    await pool.query("UPDATE leads SET notes='Concurrent human note' WHERE id=$1", [leadId]);
    await assert.rejects(reviewAgentProposal(owner, conflict.id, "confirm"), { status: 409 });
    const reduced = await proposeAgentCrm(key.token, { kind: "lead_note", id: leadId, note: "Removed permission" });
    await updateAgentPermissions(owner, key.credential.id, edit(read));
    // Existing assistant confirmation endpoint must not bypass the new credential checks.
    await assert.rejects(confirmAction(owner, reduced.id), { status: 409 });
    await assert.rejects(proposeAgentCrm(key.token, { kind: "lead_note", id: leadId, note: "Not allowed" }), { status: 403 });
    await updateAgentPermissions(owner, key.credential.id, edit(write));
    const expired = await proposeAgentCrm(key.token, { kind: "lead_note", id: leadId, note: "Expired action" });
    await pool.query("UPDATE assistant_actions SET expires_at=now()-interval '1 second' WHERE id=$1", [expired.id]);
    await assert.rejects(reviewAgentProposal(owner, expired.id, "confirm"), { status: 410 });
    const blocked = await proposeAgentCrm(key.token, { kind: "lead_note", id: leadId, note: "Inactive target" });
    await pool.query("UPDATE users SET active=false WHERE id=$1", [employee.id]);
    await assert.rejects(reviewAgentProposal(owner, blocked.id, "confirm"), { status: 409 });
    await pool.query("UPDATE users SET active=true WHERE id=$1", [employee.id]);
    const app = express(); app.use(express.json()); app.use("/api/agent", agentRouter);
    server = await new Promise<ReturnType<typeof app.listen>>(resolve => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
    const url = `http://127.0.0.1:${(server.address() as {port: number}).port}/api/agent`;
    const headers = { Authorization: `Bearer ${key.token}`, "Content-Type": "application/json" };
    const doc = await (await fetch(`${url}/openapi.json`)).json() as Record<string, any>;
    assert.ok(doc.components.schemas.CrmAction);
    assert.ok(doc.paths["/crm/proposals"].post);
    assert.equal((await fetch(`${url}/crm/records?resource=leads&id=${leadId}`, { headers })).status, 200);
    assert.equal((await fetch(`${url}/crm/records?resource=leads`)).status, 401);
    assert.equal((await fetch(`${url}/crm/proposals/${reduced.id}/confirm`, { method: "POST", headers, body: "{}" })).status, 404);
    const viaHttp = await fetch(`${url}/crm/proposals`, { method: "POST", headers, body: JSON.stringify({ kind: "lead_value", id: leadId, value: 10 }) });
    assert.equal(viaHttp.status, 201);
    await updateAgentPermissions(owner, key.credential.id, edit([]));
    assert.equal((await fetch(`${url}/crm/records?resource=leads&id=${leadId}`, { headers })).status, 403);
    assert.ok(await getAgentCard(key.token)); // same key, card read unaffected
    await assert.rejects(updateAgentCard(key.token, { name: "No card write permission" }), { status: 403 });
    await updateAgentPermissions(owner, key.credential.id, edit(write));
    const revoked = await proposeAgentCrm(key.token, { kind: "lead_note", id: leadId, note: "Revoked key" });
    await revokeAgentCredential(owner, key.credential.id);
    await assert.rejects(reviewAgentProposal(owner, revoked.id, "confirm"), { status: 409 });
    await assert.rejects(searchAgentCrm(key.token, { resource: "leads" }), { status: 401 });
    assert.equal((await pool.query("SELECT notes FROM leads WHERE id=$1", [leadId])).rows[0].notes, "Concurrent human note");
    assert.equal(JSON.stringify(await getAgentAccess(owner)).includes(key.token), false);
    assert.deepEqual((await pool.query("SELECT id,user_id,name FROM business_card WHERE id='default'")).rows[0], originalPrimary);
  } finally {
    if (server) await new Promise<void>((resolve, reject) => server!.close(e => e ? reject(e) : resolve()));
    await pool.query("DELETE FROM admin_audit_logs WHERE actor_id=ANY($1::text[])", [ids]);
    await pool.query("DELETE FROM leads WHERE id=$1", [leadId]);
    await pool.query("DELETE FROM contacts WHERE id=$1", [contactId]);
    await pool.query("DELETE FROM business_card WHERE user_id=ANY($1::text[])", [ids]);
    await pool.query("DELETE FROM users WHERE id=ANY($1::text[])", [ids]);
  }
});
