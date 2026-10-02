import test from "node:test";
import assert from "node:assert/strict";
import { createInvitationToken, hashInvitationToken, invitationStatus } from "./client-invitations.ts";

test("invitation tokens contain 256 random bits and only their hashes are stored", () => {
  const first = createInvitationToken();
  const second = createInvitationToken();
  assert.match(first.token, /^[a-f0-9]{64}$/);
  assert.notEqual(first.token, second.token);
  assert.notEqual(first.tokenHash, first.token);
  assert.equal(first.tokenHash, hashInvitationToken(first.token));
  assert.notEqual(first.tokenHash, hashInvitationToken(second.token));
});

test("invitation state handles expiration, revocation and consumption", () => {
  const now = new Date("2026-10-02T12:00:00Z");
  const active = { expiresAt: new Date("2026-10-03T12:00:00Z"), revokedAt: null, acceptedAt: null };
  assert.equal(invitationStatus(active, now), "pending");
  assert.equal(invitationStatus({ ...active, expiresAt: now }, now), "expired");
  assert.equal(invitationStatus({ ...active, revokedAt: now }, now), "revoked");
  assert.equal(invitationStatus({ ...active, acceptedAt: now }, now), "accepted");
});