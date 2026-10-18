import { randomUUID } from "node:crypto";
import { pool } from "@workspace/db";
import { sendClientFormEmail } from "../email";
import { logger } from "../logger";
import { ensureAssistantStore } from "./store";
import { permits, type AssistantUser } from "./security";

const EVENTS = [
  { key: "new_lead", permission: "leads", sql: `SELECT 'lead-created:'||id AS event_key, 'Nuevo lead' AS title, name AS body, '/admin#leads' AS url FROM leads WHERE created_at >= $1` },
  { key: "lead_change", permission: "leads", sql: `SELECT 'lead-activity:'||a.id AS event_key, 'Actividad del CRM' AS title, l.name||' · '||a.event||coalesce(' · '||a.field,'') AS body, '/admin#leads' AS url FROM lead_activities a JOIN leads l ON l.id=a.lead_id WHERE a.created_at >= $1 AND a.event IN ('stage_changed','field_updated','note_added','Call completed')` },
  { key: "guide_change", permission: "leads", sql: `SELECT 'guide:'||id||':'||extract(epoch from updated_at)::text AS event_key, 'Guía de llamada actualizada' AS title, title AS body, '/admin#call_guides' AS url FROM call_guides WHERE updated_at >= $1` },
  { key: "form_submission", permission: "clients", sql: `SELECT 'estimate:'||invitation_id||':'||user_id||':'||extract(epoch from submitted_at)::text AS event_key, 'Formulario recibido' AS title, name AS body, '/admin#forms' AS url FROM client_estimate_responses WHERE submitted_at >= $1 UNION ALL SELECT 'profile:'||user_id||':'||extract(epoch from updated_at)::text, 'Perfil de empresa actualizado', company_name, '/admin#forms' FROM client_company_profiles WHERE updated_at >= $1` },
];
export function notificationDto(row: Record<string, any>) {
  return { id: row.id, title: row.title, body: row.body, url: row.url,
    readAt: row.read_at ? new Date(row.read_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(), emailStatus: row.email_status };
}
export async function getPreferences(user: AssistantUser) {
  await pool.query("INSERT INTO assistant_preferences(user_id) VALUES($1) ON CONFLICT DO NOTHING", [user.id]);
  return (await pool.query("SELECT * FROM assistant_preferences WHERE user_id=$1", [user.id])).rows[0];
}
const scans = new Map<string, number>();
export async function collectNotifications(user: AssistantUser, force = false) {
  if (!force && (scans.get(user.id) ?? 0) > Date.now() - 5000) return;
  scans.set(user.id, Date.now());
  // Bound the memory of opportunistic page polls; delivery itself is durable.
  if (scans.size > 500) scans.delete(scans.keys().next().value!);
  const prefs = await getPreferences(user);
  if (!prefs.in_app && !prefs.email) return;
  for (const event of EVENTS) {
    if (!prefs.events.includes(event.key) || !permits(user, event.permission)) continue;
    const result = await pool.query(
      `SELECT e.* FROM (${event.sql}) e
       WHERE NOT EXISTS(SELECT 1 FROM assistant_notifications n WHERE n.user_id=$2 AND n.event_key=e.event_key)
       ORDER BY e.event_key LIMIT 30`, [prefs.created_at, user.id]);
    for (const row of result.rows) {
      await pool.query(
        `INSERT INTO assistant_notifications(id,user_id,event_key,permission,title,body,url,read_at,email_status)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(user_id,event_key) DO NOTHING`,
        [randomUUID(), user.id, row.event_key, event.permission, row.title, String(row.body).slice(0, 1500), row.url,
          prefs.in_app ? null : new Date(), prefs.email ? "PENDING" : "DISABLED"]);
    }
  }
}
type Mail = { id: string; recipient: string; subject: string; body: string; reviewUrl: null };
export async function dispatchAssistantEmails(send: (job: Mail) => Promise<void> = sendClientFormEmail, limit = 10, onlyUserId?: string) {
  let processed = 0;
  while (processed < limit) {
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      const row = (await c.query(
        `SELECT n.*,u.email,u.name,u.role,u.active,u.permissions,p.email AS email_enabled
         FROM assistant_notifications n JOIN users u ON u.id=n.user_id JOIN assistant_preferences p ON p.user_id=n.user_id
         WHERE n.email_status='PENDING' AND n.next_email_attempt_at<=now() AND ($1::text IS NULL OR n.user_id=$1)
         ORDER BY n.created_at FOR UPDATE OF n SKIP LOCKED LIMIT 1`, [onlyUserId ?? null])).rows[0];
      if (!row) { await c.query("COMMIT"); break; }
      let permissions: string[] = [];
      try { permissions = JSON.parse(row.permissions); } catch { permissions = ["INVALID"]; }
      const user: AssistantUser = { id: row.user_id, email: row.email, name: row.name, role: row.role, active: row.active, permissions: Array.isArray(permissions) ? permissions : ["INVALID"] };
      if (!row.email_enabled || !permits(user, row.permission)) {
        await c.query("UPDATE assistant_notifications SET email_status='SKIPPED' WHERE id=$1", [row.id]);
      } else {
        const attempts = row.email_attempts + 1;
        try {
          await send({ id: `assistant-${row.id}`, recipient: row.email, subject: `[Specialist Crew] ${row.title}`, body: `${row.body}\n\nConsulta los detalles en tu CRM, en Asistente de la agencia → Alertas.`, reviewUrl: null });
          await c.query("UPDATE assistant_notifications SET email_status='SENT',email_attempts=$1 WHERE id=$2", [attempts, row.id]);
        } catch {
          await c.query(
            "UPDATE assistant_notifications SET email_status=$1,email_attempts=$2,next_email_attempt_at=now()+($3::int * interval '1 second') WHERE id=$4",
            [attempts >= 5 ? "FAILED" : "PENDING", attempts, Math.min(900, 30 * 2 ** attempts), row.id]);
          logger.warn({ notificationId: row.id, attempts }, "Assistant email delivery failed; no message contents logged");
        }
      }
      await c.query("COMMIT");
      processed++;
    } catch (error) { await c.query("ROLLBACK"); throw error; }
    finally { c.release(); }
  }
  return processed;
}
export function startAssistantNotificationWorker() {
  let running = false;
  let retryAfter = 0;
  const tick = async () => {
    if (running || Date.now() < retryAfter) return;
    running = true;
    try {
      await ensureAssistantStore();
      const users = (await pool.query(
        `SELECT u.id,u.email,u.name,u.role,u.active,u.permissions
         FROM users u JOIN assistant_preferences p ON p.user_id=u.id
         WHERE u.active=true AND u.role='ADMIN' AND (p.in_app OR p.email)`)).rows;
      for (const row of users) {
        let permissions: string[] = ["INVALID"];
        try { const p = JSON.parse(row.permissions); if (Array.isArray(p)) permissions = p; } catch { /* deny unknown permissions */ }
        await collectNotifications({ ...row, permissions }, true);
      }
      // Never email real people during development or browser tests.
      if (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test") await dispatchAssistantEmails();
    } catch {
      retryAfter = Date.now() + 300000;
      logger.warn("Assistant alert worker unavailable; retrying after backoff");
    } finally { running = false; }
  };
  const timer = setInterval(() => { void tick(); }, 45000);
  timer.unref();
  void tick();
}
