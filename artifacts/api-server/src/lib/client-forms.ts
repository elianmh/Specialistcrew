import type { Request } from "express";
import { randomUUID } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, clientFormsTable, clientInvitationsTable, usersTable } from "@workspace/db";
import { CreateClientFormBody, UpdateClientCompanyProfileBody, CreateClientInvitationBody } from "@workspace/api-zod";
import { createInvitationToken, OnboardingError } from "./client-invitations";

export const defaultClientForm = {
  title: "Perfil de tu empresa", description: "Cuéntanos sobre tu negocio y los servicios que te interesan.",
  submitLabel: "Guardar información",
  coreFields: [
    ["companyName", "Nombre de la empresa"], ["contactName", "Persona de contacto"], ["phone", "Teléfono"],
    ["industry", "Industria o productos"], ["website", "Sitio web"], ["socialLinks", "Enlaces a tus perfiles sociales"],
    ["currentNetworks", "Redes que ya tienes"], ["targetNetworks", "Redes que quieres tener"],
    ["videoProduction", "Producción de videos"], ["advertisingPlatforms", "Plataformas de publicidad"],
    ["services", "Servicios de interés"], ["goals", "Qué vendes y qué quieres lograr"],
  ].map(([key, label]) => ({ key, label, enabled: true, required: key === "companyName" || key === "contactName" })),
  customFields: [],
};

export type FormDefinition = z.infer<typeof CreateClientFormBody>;
export type ProfileUpdate = z.infer<typeof UpdateClientCompanyProfileBody>;

export function parseFormDefinition(input: unknown): FormDefinition {
  const parsed = CreateClientFormBody.safeParse(input);
  if (!parsed.success) throw new OnboardingError(400, "Revisa el título, los campos y las opciones del formulario.");
  const form = parsed.data;
  if (!form.title.trim() || !form.submitLabel.trim()) throw new OnboardingError(400, "El título y el botón no pueden estar vacíos.");
  const coreKeys = form.coreFields.map(f => f.key);
  const customIds = form.customFields.map(f => f.id);
  if (new Set(coreKeys).size !== coreKeys.length || new Set(customIds).size !== customIds.length) {
    throw new OnboardingError(400, "Cada campo debe tener un identificador único.");
  }
  for (const key of form.kind === "estimate" || form.kind === "questionnaire" ? [] : ["companyName", "contactName"]) {
    if (!form.coreFields.some(f => f.key === key && f.enabled && f.required)) {
      throw new OnboardingError(400, "Empresa y persona de contacto deben estar visibles y ser obligatorias.");
    }
  }
  if (form.kind !== "estimate" && form.contentSections?.length) {
    throw new OnboardingError(400, "Selecciona el tipo estimado para incluir contenido y precios.");
  }
  if (form.kind === "questionnaire" && !form.customFields.length) throw new OnboardingError(400, "Agrega al menos una pregunta a esta plantilla.");
  if (Buffer.byteLength(JSON.stringify(form), "utf8") > 450000) throw new OnboardingError(400, "El contenido del formulario es demasiado grande.");
  for (const section of form.contentSections || []) {
    const columns = section.columns || [];
    const rows = section.rows || [];
    if ((!section.title.trim() && !section.body.trim() && !columns.length) ||
        columns.some(column => !column.trim()) ||
        rows.some(row => !columns.length || row.length !== columns.length)) {
      throw new OnboardingError(400, "Revisa las secciones: cada tabla necesita encabezados y el mismo número de celdas por fila.");
    }
  }
  for (const field of [...form.coreFields, ...form.customFields]) {
    if (!field.label.trim()) throw new OnboardingError(400, "Los campos deben tener una etiqueta.");
  }
  for (const field of form.customFields) {
    if (["__proto__", "constructor", "prototype"].includes(field.id) || coreKeys.includes(field.id as typeof coreKeys[number])) {
      throw new OnboardingError(400, "Ese identificador de campo está reservado.");
    }
    if (["select", "multiselect"].includes(field.type) &&
        (!field.options.length || field.options.some(o => !o.trim()) || new Set(field.options).size !== field.options.length)) {
      throw new OnboardingError(400, "Las listas deben tener opciones únicas y no vacías.");
    }
  }
  return form;
}

export function validateFormAnswers(definition: unknown, input: ProfileUpdate) {
  const form = parseFormDefinition(definition || defaultClientForm);
  for (const field of form.coreFields.filter(f => f.enabled && f.required)) {
    const value = input.information[field.key];
    if (typeof value === "string" ? !value.trim() : Array.isArray(value) && !value.length) {
      throw new OnboardingError(400, `Completa el campo: ${field.label}.`);
    }
  }
  validateCustomAnswers(form, input.answers);
}

export function validateCustomAnswers(form: FormDefinition, answers: ProfileUpdate["answers"]) {
  if (Object.keys(answers).some(id => !form.customFields.some(f => f.id === id))) {
    throw new OnboardingError(400, "La respuesta contiene campos que no pertenecen a este formulario.");
  }
  for (const field of form.customFields) {
    const value = answers[field.id];
    const empty = value === undefined || (typeof value === "string" && !value.trim()) || (Array.isArray(value) && !value.length);
    if (empty) {
      if (field.required) throw new OnboardingError(400, `Completa el campo: ${field.label}.`);
      continue;
    }
    let valid = false;
    if (field.type === "checkbox") valid = typeof value === "boolean" && (!field.required || value);
    else if (field.type === "number") valid = typeof value === "number" && Number.isFinite(value);
    else if (field.type === "multiselect") valid = Array.isArray(value) && new Set(value).size === value.length && value.every(v => field.options.includes(v));
    else if (typeof value === "string") {
      valid = field.type === "select" ? field.options.includes(value) :
        field.type === "email" ? z.string().email().safeParse(value).success :
        field.type === "url" ? /^https?:\/\//i.test(value) && z.string().url().safeParse(value).success :
        field.type === "date" ? /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value : true;
    }
    if (!valid) throw new OnboardingError(400, `Revisa el valor de: ${field.label}.`);
  }
}

export function formSiteOrigin(req: Request) {
  const configuredOrigin = process.env.PUBLIC_APP_URL;
  if (configuredOrigin) return new URL(configuredOrigin).origin;
  if (process.env.NODE_ENV === "production") throw new OnboardingError(503, "Configura PUBLIC_APP_URL para devolver enlaces públicos.");
  // Used only for development; production never trusts a request's Host.
  const origin = req.get("origin");
  if (origin && /^https?:\/\//.test(origin)) return new URL(origin).origin;
  const host = (req.get("x-forwarded-host") || req.get("host") || "").split(",")[0].trim();
  if (!/^[a-zA-Z0-9.:[\]-]+$/.test(host)) throw new OnboardingError(400, "No se pudo determinar la dirección del sitio.");
  const protocol = req.get("x-forwarded-proto")?.split(",")[0].trim() || req.protocol;
  return `${protocol === "https" ? "https" : "http"}://${host}`;
}

export function serializeClientForm(row: typeof clientFormsTable.$inferSelect) {
  return { id: row.id, definition: parseFormDefinition(row.definition), archived: !!row.archivedAt,
    createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() };
}

export async function listClientForms() {
  return { forms: (await db.select().from(clientFormsTable).orderBy(desc(clientFormsTable.updatedAt))).map(serializeClientForm) };
}

export async function getClientForm(id: string, origin: string) {
  const [row] = await db.select().from(clientFormsTable).where(eq(clientFormsTable.id, id));
  if (!row) throw new OnboardingError(404, "No encontramos ese formulario.");
  return { form: serializeClientForm(row), previewUrl: `${origin}/formularios/${row.id}` };
}

export async function saveClientForm(input: unknown, origin: string, actorId: string | null, id?: string) {
  const definition = parseFormDefinition(input);
  if (id) {
    const [updated] = await db.update(clientFormsTable).set({ definition, updatedAt: new Date() })
      .where(and(eq(clientFormsTable.id, id), isNull(clientFormsTable.archivedAt))).returning();
    if (!updated) throw new OnboardingError(404, "El formulario no existe o está archivado.");
  } else {
    id = randomUUID();
    await db.insert(clientFormsTable).values({ id, definition, createdBy: actorId });
  }
  return getClientForm(id, origin);
}

export async function archiveClientForm(id: string) {
  const [row] = await db.update(clientFormsTable).set({ archivedAt: new Date(), updatedAt: new Date() })
    .where(eq(clientFormsTable.id, id)).returning({ id: clientFormsTable.id });
  if (!row) throw new OnboardingError(404, "No encontramos ese formulario.");
}

export async function deleteClientForm(id: string) {
  // Invitations/profiles contain independent snapshots, not a template FK.
  // Delete only the reusable template; never cascade into client data.
  const [row] = await db.delete(clientFormsTable).where(eq(clientFormsTable.id, id)).returning({ id: clientFormsTable.id });
  if (!row) throw new OnboardingError(404, "No encontramos ese formulario.");
}

export async function externalInvitationActor() {
  const candidates = await db.select().from(usersTable).where(and(eq(usersTable.role, "ADMIN"), eq(usersTable.active, true)));
  const actor = candidates.find(u => {
    try { const p = JSON.parse(u.permissions || "[]"); return Array.isArray(p) && (!p.length || p.includes("clients")); } catch { return false; }
  });
  if (!actor) throw new OnboardingError(409, "Necesitas un administrador activo con permiso de Clientes.");
  return actor.id;
}

export async function issueClientInvitation(input: unknown, actorId: string, origin: string) {
  const parsed = CreateClientInvitationBody.safeParse(input);
  if (!parsed.success || !parsed.data.companyName.trim()) throw new OnboardingError(400, "Introduce un correo válido y el nombre de la compañía.");
  let formDefinition = null;
  if (parsed.data.formId) {
    const { form } = await getClientForm(parsed.data.formId, origin);
    if (form.archived) throw new OnboardingError(409, "No puedes invitar con un formulario archivado.");
    formDefinition = form.definition;
  }
  const { token, tokenHash } = createInvitationToken();
  const id = randomUUID(), expiresAt = new Date(Date.now() + 14 * 86400000);
  await db.insert(clientInvitationsTable).values({
    id, email: parsed.data.email?.trim().toLowerCase() || "", companyName: parsed.data.companyName.trim(),
    tokenHash, createdBy: actorId, expiresAt, formDefinition, trackingEnabled: true,
  });
  return { id, token, expiresAt: expiresAt.toISOString(), url: `${origin}/bienvenida#invite=${token}` };
}