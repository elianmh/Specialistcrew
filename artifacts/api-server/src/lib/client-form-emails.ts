import { and, asc, eq, isNull, lte } from "drizzle-orm";
import { db, clientFormEmailJobsTable } from "@workspace/db";
import { clientFormNotificationAddress, sendClientFormEmail } from "./email";
import { logger } from "./logger";
import type { FormDefinition, ProfileUpdate } from "./client-forms";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type EmailJob = typeof clientFormEmailJobsTable.$inferSelect;

export function submissionSummary(form: FormDefinition, name: string, email: string, answers: ProfileUpdate["answers"], information?: Record<string, unknown>) {
  const lines = [`Formulario: ${form.title}`, `Nombre: ${name}`, `Email: ${email}`];
  const valueText = (value: unknown) => Array.isArray(value) ? value.join(", ") : typeof value === "boolean" ? (value ? "Sí" : "No") : String(value ?? "");
  for (const field of form.coreFields) {
    if (field.enabled && information?.[field.key] !== undefined) lines.push(`${field.label}: ${valueText(information[field.key])}`);
  }
  for (const field of form.customFields) {
    if (answers[field.id] !== undefined) lines.push(`${field.label}: ${valueText(answers[field.id])}`);
  }
  return lines.join("\n");
}

export async function queueClientFormEmails(tx: Transaction, input: {
  invitationId: string; submissionId?: string; form: FormDefinition; name: string; email: string;
  answers: ProfileUpdate["answers"]; information?: Record<string, unknown>; origin: string;
}) {
  const summary = submissionSummary(input.form, input.name, input.email, input.answers, input.information);
  const body = `Recibimos el formulario enviado.\n\n${summary}\n\nEnviar este formulario no compra ni acepta automáticamente ningún paquete.`;
  const key = input.submissionId || input.invitationId;
  // Stable job IDs deduplicate retries of the same submission, independently
  // for the two recipients. Enqueue in the same transaction as the response.
  await tx.insert(clientFormEmailJobsTable).values([
    { id: `${key}:owner`, invitationId: input.invitationId, recipientKind: "owner",
      recipient: clientFormNotificationAddress(), subject: `Nuevo formulario recibido: ${input.form.title}`,
      body, reviewUrl: `${input.origin}/admin#forms` },
    { id: `${key}:prospect`, invitationId: input.invitationId, recipientKind: "prospect",
      recipient: input.email, subject: `Confirmación de tu formulario: ${input.form.title}`,
      body, reviewUrl: null },
  ]).onConflictDoNothing({ target: clientFormEmailJobsTable.id });
}

export async function dispatchClientFormEmails(send: (job: EmailJob) => Promise<void> = sendClientFormEmail, limit = 10, invitationId?: string) {
  let processed = 0;
  while (processed < limit) {
    const found = await db.transaction(async tx => {
      const [job] = await tx.select().from(clientFormEmailJobsTable).where(and(
        isNull(clientFormEmailJobsTable.sentAt), isNull(clientFormEmailJobsTable.failedAt),
        lte(clientFormEmailJobsTable.nextAttemptAt, new Date()),
        ...(invitationId ? [eq(clientFormEmailJobsTable.invitationId, invitationId)] : []),
      )).orderBy(asc(clientFormEmailJobsTable.createdAt)).limit(1).for("update", { skipLocked: true });
      if (!job) return false;
      const attempts = job.attempts + 1;
      try {
        await send(job);
        await tx.update(clientFormEmailJobsTable).set({ attempts, sentAt: new Date() }).where(eq(clientFormEmailJobsTable.id, job.id));
      } catch {
        await tx.update(clientFormEmailJobsTable).set({
          attempts, nextAttemptAt: new Date(Date.now() + Math.min(900000, 30000 * 2 ** attempts)),
          failedAt: attempts >= 5 ? new Date() : null,
        }).where(eq(clientFormEmailJobsTable.id, job.id));
        // No message body, addresses, or SMTP credentials in logs.
        logger.warn({ jobId: job.id, attempts, exhausted: attempts >= 5 }, "Client form email delivery failed");
      }
      return true;
    });
    if (!found) break;
    processed++;
  }
  return processed;
}

export function startClientFormEmailWorker() {
  // Development keeps an explicit pending outbox so tests never email real
  // prospects/owners. Published production instances deliver automatically.
  if (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test") {
    logger.info("Client form emails remain queued in development; delivery starts in production");
    return;
  }
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try { await dispatchClientFormEmails(); }
    catch { logger.error("Client form email worker failed; queued submissions will retry"); }
    finally { running = false; }
  };
  void tick();
  setInterval(() => { void tick(); }, 15000).unref();
}