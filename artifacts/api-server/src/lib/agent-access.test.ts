import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import { pool } from "@workspace/db";
import agentRouter from "../routes/agent-card";
import { ensureAgentAccessStore } from "./agent-access-store";
import { createAgentCredential, getAgentAccess, getAgentCard, updateAgentCard, revokeAgentCredential, imageIsValid, cardPatch } from "./agent-access";

test("card agent input is allowlisted and executable image/link payloads are rejected", () => {
  assert.equal(cardPatch.safeParse({ role: "ADMIN", userId: "someone" }).success, false);
  assert.equal(cardPatch.safeParse({ profileImage: "javascript:alert(1)" }).success, false);
  assert.equal(cardPatch.safeParse({ links: [{ id: "a", type: "custom", label: "", value: "javascript:alert(1)" }] }).success, false);
  assert.equal(cardPatch.safeParse({ links: [{ id: "a", type: "url", label: "", value: "https://example.org" }] }).success, true);
  assert.equal(imageIsValid(Buffer.from("<svg onload='alert(1)'/>"), "image/png"), false);
  assert.equal(imageIsValid(Buffer.alloc(6 * 1024 * 1024), "image/jpeg"), false);
});

test("real card storage: profile isolation, hashed keys, consent, scopes, revocation, expiry, role checks and public OpenAPI", { skip: process.env.NODE_ENV === "production" }, async () => {
  await ensureAgentAccessStore();
  const employee = (name: string) => ({ id: randomUUID(), name: `TEST ${name}`, email: `card-agent-${randomUUID()}@example.com`, active: true, role: "ADMIN", permissions: ["card"] });
  const a = employee("Card Agent A"), b = employee("Card Agent B"), owner = { ...employee("Card Agent Owner"), permissions: [] as string[] };
  const ids = [a.id, b.id, owner.id];
  const base = { targetUserId: a.id, label: "TEST delegated card", scopes: ["card:read", "card:write", "card:upload"], expiresInDays: 7, acknowledgeDirectEdits: true };
  const primaryBefore = (await pool.query("SELECT id,user_id FROM business_card WHERE id='default'")).rows[0];
  let http: ReturnType<ReturnType<typeof express>["listen"]> | undefined;
  try {
    for (const u of [a, b, owner]) await pool.query("INSERT INTO users(id,name,email,role,active,permissions,last_signin_notified_at) VALUES($1,$2,$3,'ADMIN',true,$4,now())", [u.id, u.name, u.email, JSON.stringify(u.permissions)]);
    await assert.rejects(createAgentCredential(a, { ...base, targetUserId: b.id }), { status: 403 });
    await assert.rejects(createAgentCredential(a, { ...base, acknowledgeDirectEdits: false }));
    const read = await createAgentCredential(a, { ...base, scopes: ["card:read"], acknowledgeDirectEdits: false });
    const write = await createAgentCredential(owner, base);
    const other = await createAgentCredential(b, { ...base, targetUserId: b.id, scopes: ["card:read"] });
    assert.equal(/^sc_card_[A-Za-z0-9_-]{43}$/.test(write.token), true);
    const stored = (await pool.query("SELECT * FROM agent_credentials WHERE id=$1", [write.credential.id])).rows[0];
    assert.equal(stored.secret_hash.length, 64);
    assert.equal(JSON.stringify(stored).includes(write.token), false);
    const metadata = await getAgentAccess(a);
    assert.equal(JSON.stringify(metadata).includes(write.token), false);
    assert.equal(metadata.canChooseEmployee, false);
    assert.equal(metadata.employees.length, 1);
    assert.ok(metadata.credentials.every(k => k.targetUserId === a.id));
    assert.ok((await getAgentAccess(owner)).employees.some(x => x.id === b.id));
    const originalB = await getAgentCard(other.token);
    await assert.rejects(updateAgentCard(read.token, { name: "Must not apply" }), { status: 403 });
    await assert.rejects(updateAgentCard(write.token, { userId: b.id, name: "Must not apply" }));
    await assert.rejects(updateAgentCard(write.token, { slug: "me" }), { status: 409 });
    const edited = await updateAgentCard(write.token, { name: "TEST Card A updated by agent", links: [{ id: "web", type: "url", label: "TEST website", value: "https://example.org" }] });
    assert.equal(edited.name, "TEST Card A updated by agent");
    const secondWriter = await createAgentCredential(a, base);
    await Promise.all([
      updateAgentCard(write.token, { tagline: "TEST concurrent update A" }),
      updateAgentCard(secondWriter.token, { title: "TEST concurrent update B" }),
    ]);
    assert.ok(Date.parse((await getAgentCard(read.token)).updatedAt) > Date.parse(edited.updatedAt));
    assert.equal((await getAgentCard(other.token)).name, originalB.name);
    assert.equal((await getAgentCard(read.token)).links[0].value, "https://example.org/");
    await assert.rejects(revokeAgentCredential(b, write.credential.id), { status: 404 });
    await revokeAgentCredential(a, write.credential.id);
    await assert.rejects(getAgentCard(write.token), { status: 401 });
    const expiring = await createAgentCredential(a, { ...base, scopes: ["card:read"] });
    await pool.query("UPDATE agent_credentials SET expires_at=now()-interval '1 minute' WHERE id=$1", [expiring.credential.id]);
    await assert.rejects(getAgentCard(expiring.token), { status: 401 });
    await pool.query("UPDATE users SET active=false WHERE id=$1", [a.id]);
    await assert.rejects(getAgentCard(read.token), { status: 401 });
    await pool.query("UPDATE users SET active=true,permissions='[\"contacts\"]' WHERE id=$1", [a.id]);
    await assert.rejects(getAgentCard(read.token), { status: 401 });
    await pool.query("UPDATE users SET permissions='[\"card\"]' WHERE id=$1", [a.id]);
    const revokedIssuer = await createAgentCredential(owner, { ...base, scopes: ["card:read"] });
    await pool.query("UPDATE users SET permissions='[\"contacts\"]' WHERE id=$1", [owner.id]);
    await assert.rejects(getAgentCard(revokedIssuer.token), { status: 401 });
    await pool.query("UPDATE users SET permissions='[]' WHERE id=$1", [owner.id]);
    await pool.query("UPDATE agent_credentials SET request_count=60,window_started_at=now() WHERE id=$1", [read.credential.id]);
    await assert.rejects(getAgentCard(read.token), { status: 429 });
    await pool.query("UPDATE agent_credentials SET request_count=0 WHERE id=$1", [read.credential.id]);
    assert.ok((await getAgentAccess(a)).events.some(e => e.action === "card.updated"));
    // Real HTTP for the public scoped router: no Clerk or global MCP key required.
    const app = express(); app.use(express.json()); app.use("/api/agent", agentRouter);
    http = await new Promise<ReturnType<typeof app.listen>>(resolve => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
    const port = (http.address() as { port: number }).port, url = `http://127.0.0.1:${port}/api/agent`;
    const spec = await fetch(`${url}/openapi.json`);
    assert.equal(spec.status, 200);
    const doc = await spec.json() as Record<string, any>;
    assert.ok(doc.paths["/card"].patch);
    assert.ok(doc.components.schemas.Card.properties.name);
    assert.equal((await fetch(`${url}/card`)).status, 401);
    assert.equal((await fetch(`${url}/card`, { headers: { Authorization: `Bearer ${read.token}` } })).status, 200);
    assert.equal((await fetch(`${url}/card/image/profile`, { method: "POST", headers: { Authorization: `Bearer ${read.token}`, "Content-Type": "image/png" }, body: Buffer.from("invalid") })).status, 403);
    const primaryAfter = (await pool.query("SELECT id,user_id FROM business_card WHERE id='default'")).rows[0];
    assert.deepEqual(primaryAfter, primaryBefore, "Never claim or modify the owner's primary card in these tests");
  } finally {
    if (http) await new Promise<void>((resolve, reject) => http!.close(e => e ? reject(e) : resolve()));
    await pool.query("DELETE FROM admin_audit_logs WHERE actor_id=ANY($1::text[])", [ids]);
    await pool.query("DELETE FROM business_card WHERE user_id=ANY($1::text[])", [ids]);
    await pool.query("DELETE FROM users WHERE id=ANY($1::text[])", [ids]);
  }
});
