import { pgTable, text, jsonb, timestamp, integer, index } from "drizzle-orm/pg-core";
import { usersTable, businessCardTable } from "./users";

export const agentCredentialsTable = pgTable("agent_credentials", {
  id: text("id").primaryKey(),
  creatorId: text("creator_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  targetUserId: text("target_user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  cardId: text("card_id").notNull().references(() => businessCardTable.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  secretHash: text("secret_hash").notNull().unique(),
  prefix: text("prefix").notNull(),
  scopes: jsonb("scopes").notNull().$type<string[]>(),
  crmPermissions: jsonb("crm_permissions").notNull().default([]).$type<{section: string; read: boolean; propose: boolean}[]>(),
  crmApproverId: text("crm_approver_id").references(() => usersTable.id, { onDelete: "cascade" }),
  permissionVersion: integer("permission_version").notNull().default(1),
  supremeAdmin: integer("supreme_admin_flag").notNull().default(0),
  supremeOwnerId: text("supreme_owner_id").references(() => usersTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  windowStartedAt: timestamp("window_started_at", { withTimezone: true }).notNull().defaultNow(),
  requestCount: integer("request_count").notNull().default(0),
}, t => [index("agent_credentials_target_idx").on(t.targetUserId)]);

export const agentCardEventsTable = pgTable("agent_card_events", {
  id: text("id").primaryKey(),
  credentialId: text("credential_id").references(() => agentCredentialsTable.id, { onDelete: "set null" }),
  targetUserId: text("target_user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  credentialLabel: text("credential_label").notNull(),
  action: text("action").notNull(),
  fields: jsonb("fields").notNull().$type<string[]>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
