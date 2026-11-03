import { Router, type Request, type Response, type NextFunction } from "express";
import { getAuth, clerkClient } from "@clerk/express";
import { randomUUID } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, clientInvitationsTable, clientCompanyProfilesTable, contactsTable, clientEstimateResponsesTable, clientFormEmailJobsTable } from "@workspace/db";
import {
  CreateClientInvitationBody, CreateClientInvitationResponse, ListClientInvitationsResponse,
  CheckClientInvitationBody, CheckClientInvitationResponse, CompleteClientOnboardingBody,
  CompleteClientOnboardingResponse, GetClientCompanyProfileResponse, RevokeClientInvitationParams,
  UpdateClientCompanyProfileBody, UpdateClientCompanyProfileResponse,
  AccessClientEstimateBody, AccessClientEstimateResponse, SubmitClientEstimateBody,
} from "@workspace/api-zod";
import { requireAuth, requirePermission } from "../middleware/auth";
import { auditAdminAction } from "../middleware/adminAudit";
import { createInvitationToken, hashInvitationToken, invitationStatus, OnboardingError } from "../lib/client-invitations";
import { createClientFormsRouter, formHandler } from "./client-forms";
import { issueClientInvitation, formSiteOrigin, validateFormAnswers, parseFormDefinition, validateCustomAnswers, defaultClientForm } from "../lib/client-forms";
import { queueClientFormEmails } from "../lib/client-form-emails";

const router = Router();
const attempts = new Map<string, { count: number; until: number }>();

async function requireVerifiedIdentity(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (req.supremeAgent && req.authedUser?.id === req.supremeAgent.ownerId) {
    res.locals.verifiedEmails = [req.authedUser.email.toLowerCase()];
    next(); return;
  }
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Crea tu cuenta o inicia sesión para continuar." }); return; }
  const clerkUser = await clerkClient.users.getUser(auth.userId);
  res.locals.verifiedEmails = clerkUser.emailAddresses
    .filter(email => email.verification?.status === "verified")
    .map(email => email.emailAddress.toLowerCase());
  // requireAuth links legacy accounts by Clerk's first email. Verify that exact
  // address before invoking it, not merely any other email on the account.
  const linkingEmail = clerkUser.emailAddresses[0]?.emailAddress.toLowerCase();
  if (!linkingEmail || !res.locals.verifiedEmails.includes(linkingEmail)) {
    res.status(403).json({ error: "Verifica tu correo antes de continuar." }); return;
  }
  next();
}

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

router.use("/invitations", requireVerifiedIdentity, requireAuth, requirePermission("clients"), auditAdminAction);
router.use("/forms", requireVerifiedIdentity, requireAuth, requirePermission("clients"), auditAdminAction, createClientFormsRouter());

router.post("/invitations", formHandler(async (req, res) => {
  res.status(201).json(CreateClientInvitationResponse.parse(await issueClientInvitation(req.body, req.authedUser!.id, formSiteOrigin(req))));
}));

router.get("/invitations", async (_req, res): Promise<void> => {
  const responses = await db.select().from(clientEstimateResponsesTable);
  const emails = await db.select({
    invitationId: clientFormEmailJobsTable.invitationId, recipientKind: clientFormEmailJobsTable.recipientKind,
    sentAt: clientFormEmailJobsTable.sentAt, failedAt: clientFormEmailJobsTable.failedAt,
  }).from(clientFormEmailJobsTable);
  const rows = await db.select({
    invitation: clientInvitationsTable, profile: clientCompanyProfilesTable,
  }).from(clientInvitationsTable).leftJoin(
    clientCompanyProfilesTable, eq(clientCompanyProfilesTable.invitationId, clientInvitationsTable.id),
  ).orderBy(desc(clientInvitationsTable.createdAt));
  res.json(ListClientInvitationsResponse.parse({
    invitations: rows.map(({ invitation: i, profile }) => ({
      id: i.id, email: i.email, companyName: i.companyName,
      expiresAt: i.expiresAt.toISOString(), createdAt: i.createdAt.toISOString(),
      status: invitationStatus(i),
      formTitle: typeof i.formDefinition?.title === "string" ? i.formDefinition.title : "Formulario estándar",
      kind: i.formDefinition?.kind || "intake",
      ...(i.formDefinition?.kind === "estimate" || i.formDefinition?.kind === "questionnaire" ? {
        estimateResponses: responses.filter(r => r.invitationId === i.id).map(r => serializeEstimateResponse(r, i)),
        estimateResponse: responses.find(r => r.invitationId === i.id) ? serializeEstimateResponse(responses.find(r => r.invitationId === i.id)!, i) : undefined,
      } : {}),
      emailStatus: Object.fromEntries((["owner", "prospect"] as const).flatMap(kind => {
        const jobs = emails.filter(job => job.invitationId === i.id && job.recipientKind === kind);
        return jobs.length ? [[kind, jobs.some(job => job.failedAt) ? "failed" : jobs.every(job => job.sentAt) ? "sent" : "pending"]] : [];
      })),
      trackingEnabled: i.trackingEnabled, openCount: i.openCount,
      ...(i.sentAt ? { sentAt: i.sentAt.toISOString() } : {}),
      ...(i.firstOpenedAt ? { firstOpenedAt: i.firstOpenedAt.toISOString() } : {}),
      ...(i.lastOpenedAt ? { lastOpenedAt: i.lastOpenedAt.toISOString() } : {}),
      ...(i.startedAt ? { startedAt: i.startedAt.toISOString() } : {}),
      ...(i.acceptedAt ? { acceptedAt: i.acceptedAt.toISOString() } : {}),
      ...(profile ? { profile: serializeProfile(profile) } : {}),
    })),
  }));
});

router.delete("/invitations/:id", async (req, res): Promise<void> => {
  const parsed = RevokeClientInvitationParams.safeParse(req.params);
  if (!parsed.success) { res.status(400).json({ error: "Invitación inválida." }); return; }
  const [revoked] = await db.update(clientInvitationsTable).set({ revokedAt: new Date() })
    .where(and(eq(clientInvitationsTable.id, parsed.data.id), sql`${clientInvitationsTable.acceptedAt} IS NULL`))
    .returning({ id: clientInvitationsTable.id });
  if (!revoked) { res.status(409).json({ error: "La invitación no existe o ya fue completada." }); return; }
  res.sendStatus(204);
});

router.post("/invitations/:id/sent", formHandler(async (req, res) => {
  const parsed = RevokeClientInvitationParams.safeParse(req.params);
  if (!parsed.success) throw new OnboardingError(400, "Invitación inválida.");
  const { id } = parsed.data;
  await db.transaction(async tx => {
    const [invitation] = await tx.select().from(clientInvitationsTable).where(eq(clientInvitationsTable.id, id)).for("update");
    if (!invitation) throw new OnboardingError(404, "No encontramos esa invitación.");
    if (invitation.sentAt) return;
    if (invitationStatus(invitation) !== "pending") throw new OnboardingError(409, "Solo puedes confirmar el envío de una invitación vigente y pendiente.");
    await tx.update(clientInvitationsTable).set({ sentAt: new Date() }).where(eq(clientInvitationsTable.id, id));
  });
  res.sendStatus(204);
}));

router.post("/check", async (req, res): Promise<void> => {
  const now = Date.now();
  if (attempts.size > 1000) for (const [key, value] of attempts) if (value.until <= now) attempts.delete(key);
  const key = req.ip || "unknown";
  const previous = attempts.get(key);
  const attempt = previous && previous.until > now ? previous : { count: 0, until: now + 60000 };
  attempts.set(key, attempt);
  if (++attempt.count > 30) { res.status(429).json({ error: "Demasiados intentos. Inténtalo en un minuto." }); return; }
  const parsed = CheckClientInvitationBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Necesitas un enlace de invitación válido." }); return; }
  const [invitation] = await db.select().from(clientInvitationsTable)
    .where(eq(clientInvitationsTable.tokenHash, hashInvitationToken(parsed.data.token)));
  const estimate = invitation?.formDefinition?.kind === "estimate" || invitation?.formDefinition?.kind === "questionnaire";
  if (!invitation || (!estimate && invitationStatus(invitation) !== "pending") ||
      (estimate && (invitation.revokedAt || invitation.expiresAt <= new Date()))) {
    res.status(410).json({ error: "Esta invitación no está disponible: pudo vencer, ser revocada o ya completarse. Solicita un nuevo enlace a Specialist Crew." }); return;
  }
  // A tracked opening means this valid link loaded, not a verified recipient.
  // Increment atomically; do not retain IPs, browser fingerprints, or tokens.
  const [opened] = await db.update(clientInvitationsTable).set({
    firstOpenedAt: sql`coalesce(${clientInvitationsTable.firstOpenedAt}, now())`,
    lastOpenedAt: sql`now()`,
    openCount: sql`${clientInvitationsTable.openCount} + 1`,
    trackingEnabled: true,
  }).where(and(
    eq(clientInvitationsTable.id, invitation.id),
    ...(estimate ? [] : [sql`${clientInvitationsTable.acceptedAt} IS NULL`]),
    sql`${clientInvitationsTable.revokedAt} IS NULL`,
    sql`${clientInvitationsTable.expiresAt} > now()`,
  )).returning({ id: clientInvitationsTable.id });
  if (!opened) { res.status(410).json({ error: "Esta invitación ya no está disponible." }); return; }
  const [local, domain] = invitation.email.split("@");
  res.json(CheckClientInvitationResponse.parse({
    companyName: invitation.companyName, emailHint: invitation.email ? `${local.slice(0, 1)}***@${domain}` : "tu correo verificado",
    kind: invitation.formDefinition?.kind || "intake", shared: !invitation.email,
    expiresAt: invitation.expiresAt.toISOString(),
  }));
});

router.post("/start", requireVerifiedIdentity, requireAuth, formHandler(async (req, res) => {
  const parsed = CheckClientInvitationBody.safeParse(req.body);
  if (!parsed.success) throw new OnboardingError(400, "Necesitas un enlace de invitación válido.");
  const user = req.authedUser!;
  if (!user.active) throw new OnboardingError(403, "Tu cuenta está desactivada.");
  const result = await db.transaction(async tx => {
    const [invitation] = await tx.select().from(clientInvitationsTable)
      .where(eq(clientInvitationsTable.tokenHash, hashInvitationToken(parsed.data.token))).for("update");
    if (!invitation) throw new OnboardingError(410, "Invitación no disponible.");
    if (invitation.formDefinition?.kind === "estimate" || invitation.formDefinition?.kind === "questionnaire") throw new OnboardingError(400, "Registra tu nombre para acceder al formulario.");
    await claimInvitation(tx, invitation, req, res);
    if (invitation.email && (invitation.email !== user.email.toLowerCase() || !res.locals.verifiedEmails.includes(invitation.email))) {
      throw new OnboardingError(403, "Inicia sesión con el correo al que dirigimos esta invitación.");
    }
    if (invitation.acceptedAt && invitation.acceptedBy === user.id) return { form: parseFormDefinition(invitation.formDefinition || defaultClientForm) };
    if (invitationStatus(invitation) !== "pending") throw new OnboardingError(410, "Esta invitación ya no está disponible.");
    await tx.update(clientInvitationsTable).set({
      startedAt: sql`coalesce(${clientInvitationsTable.startedAt}, now())`,
    }).where(eq(clientInvitationsTable.id, invitation.id));
    return { form: parseFormDefinition(invitation.formDefinition || defaultClientForm) };
  });
  res.json(result);
}));

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
async function claimInvitation(tx: Transaction, invitation: typeof clientInvitationsTable.$inferSelect, req: Request, res: Response) {
  const user = req.authedUser!;
  if (!user.active || !res.locals.verifiedEmails.includes(user.email.toLowerCase())) throw new OnboardingError(403, "Usa una cuenta activa con el correo verificado.");
  if ((invitation.claimedBy && invitation.claimedBy !== user.id) ||
      (invitation.email && invitation.email !== user.email.toLowerCase())) {
    throw new OnboardingError(403, "Este enlace ya está asociado a otra cuenta. Inicia sesión con la cuenta que lo registró.");
  }
  const [claimed] = await tx.update(clientInvitationsTable).set({
    email: user.email.toLowerCase(), claimedBy: user.id,
    claimedAt: sql`coalesce(${clientInvitationsTable.claimedAt}, now())`,
  }).where(eq(clientInvitationsTable.id, invitation.id)).returning();
  return claimed;
}

function assertEstimateAccess(invitation: typeof clientInvitationsTable.$inferSelect | undefined, req: Request, res: Response) {
  if (!invitation || !["estimate", "questionnaire"].includes(String(invitation.formDefinition?.kind)) ||
      invitation.revokedAt || invitation.expiresAt <= new Date()) {
    throw new OnboardingError(410, "Este enlace de estimado no está disponible.");
  }
  const user = req.authedUser!;
  if (!user.active || !res.locals.verifiedEmails.includes(user.email.toLowerCase())) {
    throw new OnboardingError(403, "Usa una cuenta activa con el correo verificado.");
  }
  if (invitation.email && invitation.email !== user.email.toLowerCase()) {
    throw new OnboardingError(403, invitation.claimedBy
      ? "Este enlace ya está asociado a otra cuenta. Inicia sesión con la cuenta que lo registró."
      : "Inicia sesión con el correo invitado para acceder a este formulario.");
  }
  return invitation;
}

function serializeEstimateResponse(response: typeof clientEstimateResponsesTable.$inferSelect, invitation: typeof clientInvitationsTable.$inferSelect) {
  return {
    name: response.name, email: response.email, answers: response.answers,
    registeredAt: response.createdAt.toISOString(),
    ...(response.submittedAt ? { submittedAt: response.submittedAt.toISOString() } : {}),
    form: parseFormDefinition(invitation.formDefinition),
  };
}

router.post("/estimate/access", requireVerifiedIdentity, requireAuth, formHandler(async (req, res) => {
  const parsed = AccessClientEstimateBody.safeParse(req.body);
  if (!parsed.success || !parsed.data.name.trim()) throw new OnboardingError(400, "Escribe tu nombre y usa un enlace válido.");
  const result = await db.transaction(async tx => {
    const [row] = await tx.select().from(clientInvitationsTable)
      .where(eq(clientInvitationsTable.tokenHash, hashInvitationToken(parsed.data.token))).for("update");
    const invitation = await claimInvitation(tx, assertEstimateAccess(row, req, res), req, res);
    await tx.insert(clientEstimateResponsesTable).values({
      invitationId: invitation.id, userId: req.authedUser!.id,
      name: parsed.data.name.trim(), email: req.authedUser!.email.toLowerCase(),
    }).onConflictDoNothing();
    const [response] = await tx.select().from(clientEstimateResponsesTable).where(and(
      eq(clientEstimateResponsesTable.invitationId, invitation.id), eq(clientEstimateResponsesTable.userId, req.authedUser!.id),
    ));
    await tx.update(clientInvitationsTable).set({
      startedAt: sql`coalesce(${clientInvitationsTable.startedAt}, now())`,
    }).where(eq(clientInvitationsTable.id, invitation.id));
    return { form: parseFormDefinition(invitation.formDefinition), response: serializeEstimateResponse(response, invitation) };
  });
  res.json(AccessClientEstimateResponse.parse(result));
}));

router.post("/estimate/submit", requireVerifiedIdentity, requireAuth, formHandler(async (req, res) => {
  const parsed = SubmitClientEstimateBody.safeParse(req.body);
  if (!parsed.success) throw new OnboardingError(400, "Revisa las respuestas y usa un enlace válido.");
  const origin = formSiteOrigin(req);
  const result = await db.transaction(async tx => {
    const [row] = await tx.select().from(clientInvitationsTable)
      .where(eq(clientInvitationsTable.tokenHash, hashInvitationToken(parsed.data.token))).for("update");
    const invitation = await claimInvitation(tx, assertEstimateAccess(row, req, res), req, res);
    const [existing] = await tx.select().from(clientEstimateResponsesTable).where(and(
      eq(clientEstimateResponsesTable.invitationId, invitation.id), eq(clientEstimateResponsesTable.userId, req.authedUser!.id),
    ));
    if (!existing) throw new OnboardingError(409, "Registra tu nombre antes de enviar el formulario.");
    const form = parseFormDefinition(invitation.formDefinition);
    if (existing.submittedAt) return { form, response: serializeEstimateResponse(existing, invitation) };
    validateCustomAnswers(form, parsed.data.answers);
    const [saved] = await tx.update(clientEstimateResponsesTable).set({
      answers: parsed.data.answers, submittedAt: new Date(),
    }).where(and(eq(clientEstimateResponsesTable.invitationId, invitation.id), eq(clientEstimateResponsesTable.userId, req.authedUser!.id))).returning();
    await tx.update(clientInvitationsTable).set({
      acceptedAt: sql`coalesce(${clientInvitationsTable.acceptedAt}, now())`,
      acceptedBy: sql`coalesce(${clientInvitationsTable.acceptedBy}, ${req.authedUser!.id})`,
    }).where(eq(clientInvitationsTable.id, invitation.id));
    await queueClientFormEmails(tx, {
      invitationId: invitation.id, submissionId: `${invitation.id}:${req.authedUser!.id}`, form,
      name: saved.name, email: saved.email, answers: parsed.data.answers, origin,
    });
    return { form, response: serializeEstimateResponse(saved, invitation) };
  });
  res.json(AccessClientEstimateResponse.parse(result));
}));

// Check verified Clerk identity BEFORE JIT account linking in requireAuth.
router.post("/complete", requireVerifiedIdentity, requireAuth, async (req, res): Promise<void> => {
  const parsed = CompleteClientOnboardingBody.safeParse(req.body);
  if (!parsed.success || !parsed.data.information.companyName.trim() || !parsed.data.information.contactName.trim()) {
    res.status(400).json({ error: "Revisa los campos obligatorios y las opciones del formulario." }); return;
  }
  if (!req.authedUser!.active) { res.status(403).json({ error: "Tu cuenta está desactivada." }); return; }
  try {
    const profile = await db.transaction(async tx => {
      const [row] = await tx.select().from(clientInvitationsTable)
        .where(eq(clientInvitationsTable.tokenHash, hashInvitationToken(parsed.data.token))).for("update");
      if (!row) throw new OnboardingError(410, "Invitación no disponible.");
      if (row.formDefinition?.kind === "estimate" || row.formDefinition?.kind === "questionnaire") throw new OnboardingError(400, "Este enlace es para un formulario privado, no para registrar una empresa.");
      const invitation = await claimInvitation(tx, row, req, res);
      if (invitation.email !== req.authedUser!.email.toLowerCase() || !res.locals.verifiedEmails.includes(invitation.email)) {
        throw new OnboardingError(403, "Inicia sesión con el correo al que enviamos esta invitación.");
      }
      if (invitation.acceptedAt && invitation.acceptedBy === req.authedUser!.id) {
        const [existing] = await tx.select().from(clientCompanyProfilesTable)
          .where(eq(clientCompanyProfilesTable.userId, req.authedUser!.id));
        if (existing) return existing;
      }
      if (invitationStatus(invitation) !== "pending") throw new OnboardingError(410, "La invitación venció, fue revocada o ya se utilizó.");
      const [existing] = await tx.select().from(clientCompanyProfilesTable).where(eq(clientCompanyProfilesTable.userId, req.authedUser!.id));
      if (existing) throw new OnboardingError(409, "Tu cuenta ya tiene una compañía registrada. Contacta a Specialist Crew para actualizarla.");
      const information = { ...parsed.data.information, companyName: parsed.data.information.companyName.trim(), contactName: parsed.data.information.contactName.trim() };
      const answers = parsed.data.answers || {};
      validateFormAnswers(invitation.formDefinition, { information, answers });
      const [saved] = await tx.insert(clientCompanyProfilesTable).values({
        userId: req.authedUser!.id, invitationId: invitation.id,
        companyName: information.companyName, information, answers, formDefinition: invitation.formDefinition,
      }).returning();
      await tx.update(clientInvitationsTable).set({
        acceptedAt: new Date(), acceptedBy: req.authedUser!.id,
        startedAt: sql`coalesce(${clientInvitationsTable.startedAt}, now())`,
      })
        .where(eq(clientInvitationsTable.id, invitation.id));
      const [contact] = await tx.select().from(contactsTable)
        .where(sql`lower(${contactsTable.email}) = ${invitation.email}`);
      if (contact) {
        await tx.update(contactsTable).set({
          isClient: true, clientSince: contact.clientSince || new Date(), company: information.companyName, updatedAt: new Date(),
        }).where(eq(contactsTable.id, contact.id));
      } else {
        await tx.insert(contactsTable).values({
          id: randomUUID(), name: information.contactName, email: invitation.email, phone: information.phone,
          company: information.companyName, source: "INVITATION", isClient: true, clientSince: new Date(),
        });
      }
      await queueClientFormEmails(tx, {
        invitationId: invitation.id, form: parseFormDefinition(invitation.formDefinition || defaultClientForm),
        name: information.contactName, email: invitation.email, answers,
        information, origin: formSiteOrigin(req),
      });
      return saved;
    });
    res.json(CompleteClientOnboardingResponse.parse(serializeProfile(profile)));
  } catch (error) {
    if (error instanceof OnboardingError) { res.status(error.status).json({ error: error.message }); return; }
    req.log.error({ err: error }, "Client onboarding completion failed");
    res.status(500).json({ error: "No pudimos guardar tu registro. Inténtalo de nuevo; tu invitación no se perderá." });
  }
});

router.get("/profile", requireVerifiedIdentity, requireAuth, async (req, res): Promise<void> => {
  if (!req.authedUser!.active) { res.status(403).json({ error: "Tu cuenta está desactivada." }); return; }
  if (!res.locals.verifiedEmails.includes(req.authedUser!.email.toLowerCase())) {
    res.status(403).json({ error: "Verifica el correo de esta cuenta para ver su información." }); return;
  }
  const [profile] = await db.select().from(clientCompanyProfilesTable).where(eq(clientCompanyProfilesTable.userId, req.authedUser!.id));
  res.json(GetClientCompanyProfileResponse.parse({ profile: profile ? serializeProfile(profile) : null }));
});

router.put("/profile", requireVerifiedIdentity, requireAuth, formHandler(async (req, res) => {
  const user = req.authedUser!;
  if (!user.active || !res.locals.verifiedEmails.includes(user.email.toLowerCase())) {
    throw new OnboardingError(403, "No tienes acceso a esta ficha.");
  }
  const parsed = UpdateClientCompanyProfileBody.safeParse(req.body);
  if (!parsed.success) throw new OnboardingError(400, "Revisa los datos y los campos obligatorios.");
  const [profile] = await db.select().from(clientCompanyProfilesTable).where(eq(clientCompanyProfilesTable.userId, user.id));
  if (!profile) throw new OnboardingError(404, "Completa tu registro por invitación antes de editar tu empresa.");
  validateFormAnswers(profile.formDefinition, parsed.data);
  const information = { ...parsed.data.information, companyName: parsed.data.information.companyName.trim(), contactName: parsed.data.information.contactName.trim() };
  const updated = await db.transaction(async tx => {
    const [saved] = await tx.update(clientCompanyProfilesTable).set({
      information, companyName: information.companyName, answers: parsed.data.answers, updatedAt: new Date(),
    }).where(eq(clientCompanyProfilesTable.userId, user.id)).returning();
    await tx.update(contactsTable).set({
      name: information.contactName, company: information.companyName, phone: information.phone, updatedAt: new Date(),
    }).where(sql`lower(${contactsTable.email}) = ${user.email.toLowerCase()}`);
    return saved;
  });
  res.json(UpdateClientCompanyProfileResponse.parse(serializeProfile(updated)));
}));

function serializeProfile(profile: typeof clientCompanyProfilesTable.$inferSelect) {
  return { userId: profile.userId, companyName: profile.companyName, information: profile.information, createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(), answers: profile.answers,
    ...(profile.formDefinition ? { form: profile.formDefinition } : {}) };
}

export default router;