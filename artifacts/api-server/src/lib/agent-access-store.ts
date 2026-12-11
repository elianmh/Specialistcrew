import { pool } from "@workspace/db";

let pending: Promise<void> | undefined;
export function ensureAgentAccessStore() {
  if (!pending) pending = (async () => {
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      await c.query("SELECT pg_advisory_xact_lock(hashtext('agency-agent-access-store'))");
      await c.query(`
        ALTER TABLE business_card ADD COLUMN IF NOT EXISTS user_id text REFERENCES users(id) ON DELETE CASCADE;
        CREATE UNIQUE INDEX IF NOT EXISTS agent_card_owner_idx ON business_card(user_id);
        CREATE TABLE IF NOT EXISTS agent_credentials (
          id text PRIMARY KEY, creator_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          target_user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          card_id text NOT NULL REFERENCES business_card(id) ON DELETE CASCADE,
          label text NOT NULL, secret_hash text NOT NULL UNIQUE, prefix text NOT NULL, scopes jsonb NOT NULL,
          created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz,
          revoked_at timestamptz, last_used_at timestamptz,
          window_started_at timestamptz NOT NULL DEFAULT now(), request_count integer NOT NULL DEFAULT 0
        );
        ALTER TABLE agent_credentials ALTER COLUMN expires_at DROP NOT NULL;
        CREATE INDEX IF NOT EXISTS agent_credentials_target_idx ON agent_credentials(target_user_id);
        ALTER TABLE agent_credentials ADD COLUMN IF NOT EXISTS crm_permissions jsonb NOT NULL DEFAULT '[]';
        ALTER TABLE agent_credentials ADD COLUMN IF NOT EXISTS crm_approver_id text REFERENCES users(id) ON DELETE CASCADE;
        ALTER TABLE agent_credentials ADD COLUMN IF NOT EXISTS permission_version integer NOT NULL DEFAULT 1;
        ALTER TABLE agent_credentials ADD COLUMN IF NOT EXISTS supreme_admin_flag integer NOT NULL DEFAULT 0;
        ALTER TABLE agent_credentials ADD COLUMN IF NOT EXISTS supreme_owner_id text REFERENCES users(id) ON DELETE CASCADE;
        CREATE TABLE IF NOT EXISTS agent_card_events (
          id text PRIMARY KEY, credential_id text REFERENCES agent_credentials(id) ON DELETE SET NULL,
          target_user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          credential_label text NOT NULL, action text NOT NULL, fields jsonb NOT NULL,
          created_at timestamptz NOT NULL DEFAULT now()
        );
      `);
      await c.query("COMMIT");
    } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
  })().catch(e => { pending = undefined; throw e; });
  return pending;
}
