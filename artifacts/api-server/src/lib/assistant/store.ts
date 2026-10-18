import { pool } from "@workspace/db";
import { ensureCallStore } from "../call-guide-store";
import { STARTER_GUIDES } from "./starter-guides";

const DDL = `
CREATE TABLE IF NOT EXISTS assistant_conversations (
 id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, title text NOT NULL,
 archived boolean NOT NULL DEFAULT false, busy_until timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS assistant_conversations_user_idx ON assistant_conversations(user_id);
CREATE TABLE IF NOT EXISTS assistant_messages (
 id text PRIMARY KEY, conversation_id text NOT NULL REFERENCES assistant_conversations(id) ON DELETE CASCADE,
 role text NOT NULL, body text NOT NULL, metadata jsonb NOT NULL DEFAULT '{}', request_id text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS assistant_messages_request_idx ON assistant_messages(conversation_id,request_id,role);
CREATE TABLE IF NOT EXISTS assistant_actions (
 id text PRIMARY KEY, conversation_id text NOT NULL REFERENCES assistant_conversations(id) ON DELETE CASCADE,
 user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind text NOT NULL, permission text NOT NULL,
 payload jsonb NOT NULL, expected jsonb NOT NULL, preview jsonb NOT NULL, status text NOT NULL DEFAULT 'PENDING',
 expires_at timestamptz NOT NULL, result text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS assistant_preferences (
 user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 in_app boolean NOT NULL DEFAULT true, email boolean NOT NULL DEFAULT true,
 events jsonb NOT NULL DEFAULT '["new_lead","lead_change","guide_change","form_submission"]',
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS assistant_notifications (
 id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 event_key text NOT NULL, permission text NOT NULL, title text NOT NULL, body text NOT NULL, url text NOT NULL,
 read_at timestamptz, email_status text NOT NULL DEFAULT 'DISABLED', email_attempts integer NOT NULL DEFAULT 0,
 next_email_attempt_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS assistant_notifications_event_idx ON assistant_notifications(user_id,event_key);
CREATE INDEX IF NOT EXISTS assistant_notifications_user_idx ON assistant_notifications(user_id,created_at);
ALTER TABLE assistant_conversations ADD COLUMN IF NOT EXISTS lead_id text REFERENCES leads(id) ON DELETE SET NULL;
CREATE TABLE IF NOT EXISTS assistant_call_notes (
 id text PRIMARY KEY, conversation_id text NOT NULL REFERENCES assistant_conversations(id) ON DELETE CASCADE,
 user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 lead_id text NOT NULL REFERENCES leads(id) ON DELETE CASCADE, request_id text NOT NULL,
 body text NOT NULL, actor_name text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS assistant_call_notes_request_idx ON assistant_call_notes(conversation_id,request_id);
`;
let ready: Promise<void> | undefined;
export function ensureAssistantStore(): Promise<void> {
  if (!ready) ready = (async () => {
    await ensureCallStore();
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      await c.query("SET LOCAL lock_timeout='5s'");
      await c.query("SET LOCAL statement_timeout='15s'");
      await c.query("SELECT pg_advisory_xact_lock(73491826)");
      await c.query(DDL);
      for (const { id, guide } of STARTER_GUIDES) {
        await c.query(`INSERT INTO call_guides(id,title,service,description,steps,price_options)
          VALUES($1,$2,$3,$4,$5,'[]') ON CONFLICT(id) DO NOTHING`,
          [id, guide.title, guide.service, guide.description, JSON.stringify(guide.steps)]);
      }
      await c.query("COMMIT");
    } catch (err) { await c.query("ROLLBACK"); throw err; }
    finally { c.release(); }
  })().catch(err => { ready = undefined; throw err; });
  return ready;
}
