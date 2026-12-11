import { createHash, randomBytes, randomUUID } from "node:crypto";
import { pool } from "@workspace/db";
import { z } from "zod/v4";
import { getOrCreateCard } from "../routes/card";
import { ensureAgentAccessStore } from "./agent-access-store";
import { ObjectStorageService } from "./objectStorage";
import { AGENT_SECTIONS, crmPermissionsInput, validateCrmGrants } from "./agent-permissions";

type User = { id: string; name: string | null; email: string; role: string; active: boolean; permissions: string[] };
type Row = Record<string, any>;
type PoolClient = { query: (text: string, values?: any[]) => Promise<{ rows: Row[] }> };
export class AgentAccessError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
function fail(status: number, text: string): never { throw new AgentAccessError(status, text); }
const owner = (u: User) => u.role === "ADMIN" && u.active && u.permissions.length === 0;
const canCard = (u: User) => owner(u) || (u.role === "ADMIN" && u.active && u.permissions.includes("card"));
function permissions(raw: unknown): string[] {
  let value = raw;
  if (typeof value === "string") { try { value = JSON.parse(value); } catch { fail(401, "Permisos del perfil no válidos."); } }
  if (!Array.isArray(value) || !value.every(v => typeof v === "string")) fail(401, "Permisos del perfil no válidos.");
  return value;
}
function management(u: User) { if (!canCard(u)) fail(403, "Necesitas permiso de tarjetas para gestionar estos accesos."); }
const scope = z.enum(["card:read", "card:write", "card:upload"]);
const createInput = z.object({
  targetUserId: z.string().min(1).max(128), label: z.string().trim().min(1).max(100),
  scopes: z.array(scope).min(1).max(3).refine(v => new Set(v).size === v.length && v.includes("card:read"), "Incluye lectura y no repitas permisos."),
  expiresInDays: z.number().int().min(1).max(365).nullable(),
  acknowledgeDirectEdits: z.boolean(),
  crmPermissions: crmPermissionsInput.optional().default([]),
  supremeAdmin: z.boolean().optional().default(false),
  acknowledgeSupremeAdmin: z.boolean().optional().default(false),
}).strict().refine(v => !v.scopes.includes("card:upload") || v.scopes.includes("card:write"), "Subir imágenes requiere permiso de edición.")
  .refine(v => !v.scopes.includes("card:write") || v.acknowledgeDirectEdits, "Confirma que autorizas cambios públicos directos en esta tarjeta.");
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const iso = (v: any) => v ? new Date(v).toISOString() : null;
export const credentialDto = (r: Row) => ({
  id: r.id, label: r.label, targetUserId: r.target_user_id, targetName: r.target_name,
  creatorName: r.creator_name, scopes: r.scopes, prefix: r.prefix, createdAt: iso(r.created_at)!,
  crmPermissions: r.crm_permissions ?? [],
  supremeAdmin: r.supreme_admin_flag === 1,
  expiresAt: iso(r.expires_at), revokedAt: iso(r.revoked_at), lastUsedAt: iso(r.last_used_at),
});
const namesSql = `SELECT k.*,coalesce(t.name,t.email) AS target_name,coalesce(c.name,c.email) AS creator_name FROM agent_credentials k
  JOIN users t ON t.id=k.target_user_id JOIN users c ON c.id=k.creator_id`;

export async function getAgentAccess(u: User) {
  management(u); await ensureAgentAccessStore();
  const all = owner(u);
  const employees = (await pool.query(`SELECT id,coalesce(name,email) AS name,email FROM users WHERE active=true AND role='ADMIN'
    AND (id=$1 OR ($2::boolean AND permissions::jsonb ? 'card')) ORDER BY name,id`, [u.id, all])).rows;
  const credentials = (await pool.query(`${namesSql} WHERE ($1::boolean OR k.target_user_id=$2)
    ORDER BY k.created_at DESC LIMIT 200`, [all, u.id])).rows.map(credentialDto);
  const events = (await pool.query(`SELECT e.*,coalesce(u.name,u.email) AS target_name FROM agent_card_events e JOIN users u ON u.id=e.target_user_id
    WHERE ($1::boolean OR e.target_user_id=$2) ORDER BY e.created_at DESC LIMIT 30`, [all, u.id])).rows.map(r => ({
    id: r.id, targetName: r.target_name, credentialLabel: r.credential_label, action: r.action, fields: r.fields, createdAt: iso(r.created_at)!,
  }));
  return { canChooseEmployee: all, canManageCrm: all, sections: AGENT_SECTIONS, employees, credentials, events };
}
export async function createAgentCredential(u: User, raw: unknown) {
  management(u); await ensureAgentAccessStore();
  const data = createInput.parse(raw);
  if (data.supremeAdmin && !owner(u)) fail(403, "Solo el propietario puede activar Administrador supremo.");
  if (data.supremeAdmin && !data.acknowledgeSupremeAdmin) fail(400, "Confirma que autorizas acceso administrativo total y cambios sin aprobación.");
  if (!owner(u) && data.targetUserId !== u.id) fail(403, "Solo puedes crear accesos para tu propia tarjeta.");
  const targetRow = (await pool.query("SELECT * FROM users WHERE id=$1", [data.targetUserId])).rows[0];
  const target = targetRow ? { ...targetRow, permissions: permissions(targetRow.permissions) } as User : undefined;
  if (!target || !canCard(target)) fail(400, "El empleado debe estar activo y tener permiso de tarjetas.");
  if (data.crmPermissions.some(g => g.read) && !owner(u)) fail(403, "Solo el propietario puede conceder acceso al CRM.");
  const crm = validateCrmGrants(target, data.crmPermissions);
  if (owner(target) && target.id !== u.id) fail(403, "No puedes delegar la tarjeta de otro propietario.");
  if (owner(target)) {
    const primary = (await pool.query("SELECT user_id FROM business_card WHERE id='default'")).rows[0];
    if (primary?.user_id && primary.user_id !== target.id) fail(409, "La tarjeta principal pertenece a otra cuenta.");
  }
  let card;
  try { card = await getOrCreateCard(target.id, owner(target)); }
  catch (e) {
    if ((e as { code?: string }).code !== "23505") throw e;
    card = await getOrCreateCard(target.id, owner(target));
  }
  if (card.userId !== target.id) fail(409, "No se pudo confirmar el propietario de la tarjeta.");
  const token = `sc_card_${randomBytes(32).toString("base64url")}`;
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`card-agent:${target.id}`]);
    const n = (await c.query("SELECT count(*)::int AS n FROM agent_credentials WHERE target_user_id=$1 AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at>now())", [target.id])).rows[0].n;
    if (n >= 20) fail(409, "Esta tarjeta ya tiene 20 accesos activos. Revoca uno antes de crear otro.");
    const row = (await c.query(`INSERT INTO agent_credentials(id,creator_id,target_user_id,card_id,label,secret_hash,prefix,scopes,expires_at)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,CASE WHEN $9::integer IS NULL THEN NULL ELSE now()+$9::integer*interval '1 day' END) RETURNING *`,
    [randomUUID(), u.id, target.id, card.id, data.label, hash(token), token.slice(0, 16), JSON.stringify(data.scopes), data.expiresInDays])).rows[0];
    await c.query("UPDATE agent_credentials SET crm_permissions=$2,crm_approver_id=$3 WHERE id=$1", [row.id, JSON.stringify(crm), crm.length ? u.id : null]);
    await c.query("UPDATE agent_credentials SET supreme_admin_flag=$2,supreme_owner_id=$3 WHERE id=$1", [row.id, data.supremeAdmin ? 1 : 0, data.supremeAdmin ? u.id : null]);
    row.supreme_admin_flag = data.supremeAdmin ? 1 : 0;
    row.crm_permissions = crm;
    await event(c, row, "credential.created", [...data.scopes, ...crm.map(g => `crm:${g.section}:${g.propose ? "propose" : "read"}`), ...(data.supremeAdmin ? ["admin:full:direct"] : [])]);
    await c.query("COMMIT");
    return { credential: credentialDto({ ...row, target_name: target.name ?? target.email, creator_name: u.name ?? u.email }), token };
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}
export async function revokeAgentCredential(u: User, id: string) {
  management(u); await ensureAgentAccessStore();
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const old = (await c.query(`${namesSql} WHERE k.id=$1 AND ($2::boolean OR k.target_user_id=$3) FOR UPDATE OF k`, [id, owner(u), u.id])).rows[0];
    if (!old) fail(404, "Acceso no encontrado.");
    const r = (await c.query("UPDATE agent_credentials SET revoked_at=coalesce(revoked_at,now()) WHERE id=$1 RETURNING *", [id])).rows[0];
    if (!old.revoked_at) await event(c, r, "credential.revoked", []);
    await c.query("COMMIT");
    return credentialDto({ ...old, ...r });
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}
export async function updateAgentPermissions(u: User, id: string, raw: unknown) {
  management(u); await ensureAgentAccessStore();
  const data = z.object({
    scopes: z.array(scope).min(1).max(3).refine(v => v.includes("card:read") && new Set(v).size === v.length),
    crmPermissions: crmPermissionsInput, acknowledgeDirectEdits: z.boolean(),
    supremeAdmin: z.boolean().optional(),
    acknowledgeSupremeAdmin: z.boolean().optional().default(false),
  }).strict().parse(raw);
  if (data.scopes.includes("card:upload") && !data.scopes.includes("card:write")) fail(400, "Subir imágenes requiere editar.");
  if (data.scopes.includes("card:write") && !data.acknowledgeDirectEdits) fail(400, "Confirma los cambios públicos directos de la tarjeta.");
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const old = (await c.query(`${namesSql} WHERE k.id=$1 AND ($2::boolean OR k.target_user_id=$3) FOR UPDATE OF k`, [id, owner(u), u.id])).rows[0];
    if (!old) fail(404, "Acceso no encontrado.");
    const supremeAdmin = data.supremeAdmin ?? old.supreme_admin_flag === 1;
    if (!owner(u) && (supremeAdmin || old.supreme_admin_flag === 1)) fail(403, "Solo el propietario puede editar un acceso supremo.");
    if (supremeAdmin && !data.acknowledgeSupremeAdmin) fail(400, "Confirma que autorizas acceso administrativo total y cambios sin aprobación.");
    if (old.revoked_at || (old.expires_at && new Date(old.expires_at).getTime() <= Date.now())) fail(409, "La clave ya no está activa.");
    const row = (await c.query("SELECT * FROM users WHERE id=$1 FOR SHARE", [old.target_user_id])).rows[0];
    const target = { ...row, permissions: permissions(row.permissions) } as User;
    if (!canCard(target)) fail(403, "El empleado ya no tiene permiso de tarjetas.");
    let crm = old.crm_permissions ?? [];
    if (owner(u)) crm = validateCrmGrants(target, data.crmPermissions);
    else if (JSON.stringify(data.crmPermissions) !== JSON.stringify(crm)) fail(403, "Solo el propietario puede editar los permisos del CRM.");
    const saved = (await c.query(`UPDATE agent_credentials SET scopes=$2,crm_permissions=$3,
      crm_approver_id=CASE WHEN $4 THEN $5 ELSE crm_approver_id END,
      supreme_admin_flag=$6,supreme_owner_id=$7,
      permission_version=permission_version+1 WHERE id=$1 RETURNING *`,
      [id, JSON.stringify(data.scopes), JSON.stringify(crm), owner(u), crm.length ? u.id : null, supremeAdmin ? 1 : 0, supremeAdmin ? u.id : null])).rows[0];
    await event(c, saved, "credential.permissions_updated", [...data.scopes, ...crm.map((g: any) => `crm:${g.section}:${g.propose ? "propose" : "read"}`), ...(supremeAdmin ? ["admin:full:direct"] : [])]);
    await c.query("COMMIT");
    return credentialDto({ ...old, ...saved });
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}
async function event(c: PoolClient, k: Row, action: string, fields: string[]) {
  await c.query(`INSERT INTO agent_card_events(id,credential_id,target_user_id,credential_label,action,fields)
    VALUES($1,$2,$3,$4,$5,$6)`, [randomUUID(), k.id, k.target_user_id, k.label, action, JSON.stringify(fields)]);
}
export async function withAgentKey<T>(token: string, required: string, fn: (c: PoolClient, k: Row) => Promise<T>, cost = 1): Promise<T> {
  if (!/^sc_card_[A-Za-z0-9_-]{43}$/.test(token)) fail(401, "Clave inválida o sin acceso.");
  await ensureAgentAccessStore();
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const k = (await c.query(`SELECT k.*,t.role AS target_role,t.active AS target_active,t.permissions AS target_permissions,
      c.role AS creator_role,c.active AS creator_active,c.permissions AS creator_permissions,
      c.name AS creator_name,c.email AS creator_email,t.name AS target_name,t.email AS target_email,
      a.role AS approver_role,a.active AS approver_active,a.permissions AS approver_permissions,
      a.name AS approver_name,a.email AS approver_email,b.user_id AS bound_user_id
      FROM agent_credentials k JOIN users t ON t.id=k.target_user_id JOIN users c ON c.id=k.creator_id
      LEFT JOIN users a ON a.id=k.crm_approver_id
      JOIN business_card b ON b.id=k.card_id WHERE k.secret_hash=$1 FOR UPDATE OF k,b FOR SHARE OF t,c`, [hash(token)])).rows[0];
    if (!k || k.revoked_at || (k.expires_at && new Date(k.expires_at).getTime() <= Date.now())) fail(401, "Clave vencida, revocada o inválida.");
    const target: User = { id: k.target_user_id, name: "", email: "", role: k.target_role, active: k.target_active, permissions: permissions(k.target_permissions) };
    const creator: User = { id: k.creator_id, name: "", email: "", role: k.creator_role, active: k.creator_active, permissions: permissions(k.creator_permissions) };
    if (!canCard(target) || !canCard(creator) || (!owner(creator) && creator.id !== target.id) || k.bound_user_id !== target.id) fail(401, "El perfil o su autorización ya no están activos.");
    if (required === "admin:full") {
      if (k.supreme_admin_flag !== 1 || !k.supreme_owner_id) fail(403, "Esta clave no tiene Administrador supremo.");
      const row = (await c.query("SELECT * FROM users WHERE id=$1 FOR SHARE", [k.supreme_owner_id])).rows[0];
      if (!row || !owner({ ...row, permissions: permissions(row.permissions) } as User)) fail(403, "El propietario que autorizó esta clave ya no tiene acceso total.");
      k.supremeOwner = { id: row.id, name: row.name, email: row.email, role: row.role, active: row.active, permissions: [] };
    } else if (required === "crm") {
      const approver = k.crm_approver_id ? { id: k.crm_approver_id, role: k.approver_role, active: k.approver_active, permissions: permissions(k.approver_permissions) } as User : undefined;
      if (!approver || !owner(approver) || !Array.isArray(k.crm_permissions) || !k.crm_permissions.some((g: any) => g.read))
        fail(403, "Esta clave no tiene acceso autorizado al CRM.");
    } else if (!Array.isArray(k.scopes) || !k.scopes.includes(required)) fail(403, "Esta clave no permite esa operación.");
    const reset = Date.now() - new Date(k.window_started_at).getTime() >= 60_000;
    const count = reset ? cost : k.request_count + cost;
    if (count > 60) fail(429, "Límite temporal alcanzado. Espera un minuto antes de continuar.");
    await c.query("UPDATE agent_credentials SET last_used_at=now(),request_count=$2,window_started_at=CASE WHEN $3 THEN now() ELSE window_started_at END WHERE id=$1", [k.id, count, reset]);
    const result = await fn(c, k);
    await c.query("COMMIT"); return result;
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}
const cardSql = `SELECT id,name,title,company,tagline,slug,tags,links,profile_image AS "profileImage",banner_image AS "bannerImage",
  banner_color AS "bannerColor",accent_color AS "accentColor",banner_bg_color AS "bannerBgColor",
  profile_photo_size AS "profilePhotoSize",banner_position_x AS "bannerPositionX",banner_position_y AS "bannerPositionY",updated_at AS "updatedAt"
  FROM business_card WHERE id=$1 AND user_id=$2`;
async function readBoundCard(c: PoolClient, k: Row): Promise<Row> {
  const r = (await c.query(cardSql, [k.card_id, k.target_user_id])).rows[0];
  if (!r) fail(404, "La tarjeta vinculada ya no existe.");
  return { ...r, tags: JSON.parse(r.tags), links: JSON.parse(r.links), updatedAt: iso(r.updatedAt)! };
}
export const getAgentCard = (token: string) => withAgentKey(token, "card:read", readBoundCard);
const webUrl = (v: string) => {
  try { const u = new URL(v.includes("://") ? v : `https://${v}`); return ["https:", "http:"].includes(u.protocol) && !!u.hostname && !u.username && !u.password && !/\s/.test(v); } catch { return false; }
};
const link = z.object({
  id: z.string().min(1).max(80), type: z.enum(["phone", "email", "url", "instagram", "tiktok", "whatsapp", "cashapp", "location", "linkedin", "twitter", "custom"]),
  label: z.string().max(120), value: z.string().trim().min(1).max(2000).regex(/^[^\u0000-\u001f\u007f]+$/),
}).strict().superRefine((v, ctx) => {
  let ok = true;
  if (["url", "custom"].includes(v.type)) ok = webUrl(v.value) && (v.type !== "custom" || /^https?:\/\//i.test(v.value));
  if (v.type === "email") ok = z.email().safeParse(v.value).success;
  if (["phone", "whatsapp"].includes(v.type)) ok = /^[+0-9() .-]{3,40}$/.test(v.value);
  if (["instagram", "tiktok"].includes(v.type)) ok = /^@?[A-Za-z0-9._-]{1,120}$/.test(v.value);
  if (["linkedin", "twitter"].includes(v.type)) ok = /^https?:\/\//i.test(v.value) ? webUrl(v.value) : /^@?[A-Za-z0-9._-]{1,120}$/.test(v.value);
  if (v.type === "cashapp") ok = /^\$?[A-Za-z0-9_]{1,40}$/.test(v.value);
  if (!ok) ctx.addIssue({ code: "custom", message: "El valor no es válido para este tipo de enlace.", path: ["value"] });
}).transform(v => /^https?:\/\//i.test(v.value) ? { ...v, value: new URL(v.value).href } : v);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const cardPatch = z.object({
  name: z.string().max(120).optional(), title: z.string().max(150).optional(), company: z.string().max(150).optional(),
  tagline: z.string().max(1000).optional(), slug: z.string().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  tags: z.array(z.string().max(60)).max(20).optional(), links: z.array(link).max(30).refine(v => new Set(v.map(x => x.id)).size === v.length, "Los IDs de enlaces deben ser únicos.").optional(),
  bannerColor: color.optional(), accentColor: color.optional(), bannerBgColor: color.optional(),
  profilePhotoSize: z.number().int().min(60).max(140).optional(),
  bannerPositionX: z.number().int().min(0).max(100).optional(), bannerPositionY: z.number().int().min(0).max(100).optional(),
}).strict().refine(v => Object.keys(v).length > 0, "Incluye al menos un campo para modificar.");
const columns: Record<string, string> = { name: "name", title: "title", company: "company", tagline: "tagline", slug: "slug", tags: "tags", links: "links",
  bannerColor: "banner_color", accentColor: "accent_color", bannerBgColor: "banner_bg_color", profilePhotoSize: "profile_photo_size", bannerPositionX: "banner_position_x", bannerPositionY: "banner_position_y" };
export async function updateAgentCard(token: string, raw: unknown) {
  const patch = cardPatch.parse(raw);
  return withAgentKey(token, "card:write", async (c, k) => {
    if (patch.slug && ((patch.slug === "me" && k.card_id !== "default") || (k.card_id === "default" && patch.slug !== "me"))) fail(409, "El enlace /em/me está reservado para la tarjeta principal.");
    const entries = Object.entries(patch);
    const vals = entries.map(([key, value]) => ["tags", "links"].includes(key) ? JSON.stringify(value) : value);
    await c.query(`UPDATE business_card SET ${entries.map(([key], i) => `"${columns[key]}"=$${i + 1}`).join(",")},updated_at=greatest(date_trunc('milliseconds',now()),date_trunc('milliseconds',updated_at)+interval '1 millisecond')
      WHERE id=$${vals.length + 1} AND user_id=$${vals.length + 2}`, [...vals, k.card_id, k.target_user_id]);
    await event(c, k, "card.updated", entries.map(([key]) => key));
    return readBoundCard(c, k);
  });
}
const storage = new ObjectStorageService();
export function imageIsValid(bytes: Buffer, mime: string) {
  if (!bytes.length || bytes.length > 5 * 1024 * 1024) return false;
  if (mime === "image/png") return bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mime === "image/jpeg") return bytes.length >= 4 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (mime === "image/webp") return bytes.length >= 16 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  return false;
}
export async function uploadAgentCardImage(token: string, kind: string, bytes: Buffer, mime: string) {
  if (!["profile", "banner"].includes(kind)) fail(400, "Usa profile o banner.");
  if (!imageIsValid(bytes, mime)) fail(400, "Sube una imagen JPEG, PNG o WebP real, de hasta 5 MB.");
  const target = await withAgentKey(token, "card:upload", async (_c, k) => {
    if (!k.scopes.includes("card:write")) fail(403, "La imagen requiere permiso de edición.");
    return k.target_user_id as string;
  }, 10);
  let objectPath: string | undefined;
  try {
    const url = await storage.getObjectEntityUploadURL();
    objectPath = storage.normalizeObjectEntityPath(url);
    const response = await fetch(url, { method: "PUT", headers: { "Content-Type": mime }, body: new Uint8Array(bytes), signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error("Image storage unavailable");
    await storage.trySetObjectEntityAclPolicy(objectPath, { owner: target, visibility: "public" });
    const imageUrl = `/api/storage${objectPath}`;
    return await withAgentKey(token, "card:upload", async (c, k) => {
      if (!k.scopes.includes("card:write")) fail(403, "La imagen requiere permiso de edición.");
      const column = kind === "profile" ? "profile_image" : "banner_image";
      await c.query(`UPDATE business_card SET ${column}=$1,updated_at=greatest(date_trunc('milliseconds',now()),date_trunc('milliseconds',updated_at)+interval '1 millisecond') WHERE id=$2 AND user_id=$3`, [imageUrl, k.card_id, k.target_user_id]);
      await event(c, k, `image.${kind}`, [kind === "profile" ? "profileImage" : "bannerImage"]);
      return readBoundCard(c, k);
    });
  } catch (e) {
    if (objectPath) { try { const file = await storage.getObjectEntityFile(objectPath); await file.delete(); } catch { /* New failed-upload object only; never delete existing card images. */ } }
    throw e;
  }
}
