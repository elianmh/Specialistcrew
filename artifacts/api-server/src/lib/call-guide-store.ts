import { pool } from "@workspace/db";

// Additive, idempotent migration. Do not run a global schema push here:
// unrelated pre-existing schema differences must never truncate CRM data.
const CALL_STORE_DDL = `
CREATE TABLE IF NOT EXISTS call_guides (
  id text PRIMARY KEY, title text NOT NULL, service text NOT NULL,
  description text NOT NULL DEFAULT '', steps jsonb NOT NULL, price_options jsonb NOT NULL,
  archived boolean NOT NULL DEFAULT false, revision integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS call_sessions (
  id text PRIMARY KEY, lead_id text NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  guide_id text NOT NULL REFERENCES call_guides(id),
  snapshot jsonb NOT NULL, data jsonb NOT NULL, status text NOT NULL DEFAULT 'DRAFT',
  revision integer NOT NULL DEFAULT 1, actor_id text, actor_name text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS call_sessions_lead_idx ON call_sessions(lead_id);
CREATE TABLE IF NOT EXISTS contact_call_sessions (
 id text PRIMARY KEY, contact_id text NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
 guide_id text NOT NULL REFERENCES call_guides(id), snapshot jsonb NOT NULL, data jsonb NOT NULL,
 status text NOT NULL DEFAULT 'DRAFT', revision integer NOT NULL DEFAULT 1, actor_id text, actor_name text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS contact_call_sessions_contact_idx ON contact_call_sessions(contact_id);
`;
let migration: Promise<void> | undefined;

export function ensureCallStore(): Promise<void> {
  if (!migration) {
    migration = (async () => {
      const connection = await pool.connect();
      try {
        await connection.query("BEGIN");
        await connection.query("SET LOCAL lock_timeout = '5s'");
        await connection.query("SET LOCAL statement_timeout = '15s'");
        await connection.query("SELECT pg_advisory_xact_lock(73491825)");
        await connection.query(CALL_STORE_DDL);
        await connection.query("COMMIT");
      } catch (error) {
        await connection.query("ROLLBACK");
        throw error;
      } finally { connection.release(); }
    })().catch(error => { migration = undefined; throw error; });
  }
  return migration;
}
