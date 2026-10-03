import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, usersTable, clientInvitationsTable, clientFormEmailJobsTable } from "@workspace/db";
import { queueClientFormEmails, dispatchClientFormEmails } from "./client-form-emails";
import { sendClientFormEmail, transporter } from "./email";
import { defaultClientForm, parseFormDefinition } from "./client-forms";

test("mail renders submitted text escaped, with a stable message ID and no SMTP call", async () => {
  const original = transporter.sendMail;
  let captured: Record<string, unknown> = {};
  transporter.sendMail = (async (mail: Record<string, unknown>) => {
    captured = mail;
    return {};
  }) as unknown as typeof transporter.sendMail;
  try {
    await sendClientFormEmail({
      id: "fixture:owner", recipient: "fixture@example.invalid", subject: "Fixture",
      body: '<script>alert("x")</script>\nNombre: prueba', reviewUrl: null,
    });
    assert.ok(String(captured.html).includes("&lt;script&gt;"));
    assert.ok(!String(captured.html).includes("<script>"));
    assert.equal(captured.text, '<script>alert("x")</script>\nNombre: prueba');
    assert.equal(captured.messageId, "<form-fixture-owner@myspecialistcrew.com>");
  } finally { transporter.sendMail = original; }
});

test("submission outbox deduplicates, independently retries recipients, and records exhausted delivery", { skip: !process.env.DATABASE_URL }, async () => {
  const [creator] = await db.select({ id: usersTable.id }).from(usersTable).limit(1);
  assert.ok(creator, "Development fixture requires an existing user");
  const id = randomUUID();
  const form = parseFormDefinition({ ...defaultClientForm, title: "[TEST] Form mail fixture" });
  await db.insert(clientInvitationsTable).values({
    id, email: "fixture@example.invalid", companyName: "[TEST] Form mail fixture",
    tokenHash: randomUUID(), createdBy: creator.id, expiresAt: new Date(Date.now() + 60000),
  });
  try {
    const input = { invitationId: id, form, name: "Fixture", email: "fixture@example.invalid", answers: {}, origin: "https://example.invalid" };
    await db.transaction(async tx => {
      await queueClientFormEmails(tx, input);
      await queueClientFormEmails(tx, input);
    });
    let jobs = await db.select().from(clientFormEmailJobsTable).where(eq(clientFormEmailJobsTable.invitationId, id));
    assert.equal(jobs.length, 2);
    const sent: string[] = [];
    await dispatchClientFormEmails(async job => {
      if (job.recipientKind === "owner") throw new Error("Simulated SMTP failure");
      sent.push(job.id);
    }, 10, id);
    jobs = await db.select().from(clientFormEmailJobsTable).where(eq(clientFormEmailJobsTable.invitationId, id));
    assert.ok(jobs.find(job => job.recipientKind === "prospect")!.sentAt);
    assert.equal(jobs.find(job => job.recipientKind === "owner")!.attempts, 1);
    assert.equal(jobs.find(job => job.recipientKind === "owner")!.sentAt, null);
    await db.update(clientFormEmailJobsTable).set({ nextAttemptAt: new Date(0) }).where(eq(clientFormEmailJobsTable.id, `${id}:owner`));
    await dispatchClientFormEmails(async job => { sent.push(job.id); }, 10, id);
    assert.equal(new Set(sent).size, 2);
    await db.transaction(tx => queueClientFormEmails(tx, input));
    assert.equal(await dispatchClientFormEmails(async job => { sent.push(job.id); }, 10, id), 0);
    assert.equal(sent.length, 2);
    await db.update(clientFormEmailJobsTable).set({ sentAt: null, attempts: 4, nextAttemptAt: new Date(0) }).where(eq(clientFormEmailJobsTable.id, `${id}:owner`));
    await dispatchClientFormEmails(async () => { throw new Error("Simulated SMTP failure"); }, 10, id);
    jobs = await db.select().from(clientFormEmailJobsTable).where(eq(clientFormEmailJobsTable.invitationId, id));
    assert.ok(jobs.find(job => job.recipientKind === "owner")!.failedAt);
    assert.equal(await dispatchClientFormEmails(async () => { assert.fail("Exhausted job must not resend"); }, 10, id), 0);
  } finally {
    await db.delete(clientFormEmailJobsTable).where(eq(clientFormEmailJobsTable.invitationId, id));
    await db.delete(clientInvitationsTable).where(eq(clientInvitationsTable.id, id));
    await db.$client.end();
  }
});