import { pgTable, text, timestamp, jsonb, boolean, integer, uniqueIndex, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { usersTable, leadsTable, contactsTable } from "./users";

export const assistantConversationsTable = pgTable("assistant_conversations", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  leadId: text("lead_id").references(() => leadsTable.id, { onDelete: "set null" }),
  contactId: text("contact_id").references(() => contactsTable.id, { onDelete: "set null" }),
  archived: boolean("archived").notNull().default(false),
  busyUntil: timestamp("busy_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [index("assistant_conversations_user_idx").on(t.userId)]);
export const assistantMessagesTable = pgTable("assistant_messages", {
  id: text("id").primaryKey(),
  conversationId: text("conversation_id").notNull().references(() => assistantConversationsTable.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  body: text("body").notNull(),
  metadata: jsonb("metadata").notNull().default({}),
  requestId: text("request_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [uniqueIndex("assistant_messages_request_idx").on(t.conversationId, t.requestId, t.role)]);
export const assistantActionsTable = pgTable("assistant_actions", {
  id: text("id").primaryKey(),
  conversationId: text("conversation_id").notNull().references(() => assistantConversationsTable.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  permission: text("permission").notNull(),
  payload: jsonb("payload").notNull(),
  expected: jsonb("expected").notNull(),
  preview: jsonb("preview").notNull(),
  status: text("status").notNull().default("PENDING"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  result: text("result"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const assistantPreferencesTable = pgTable("assistant_preferences", {
  userId: text("user_id").primaryKey().references(() => usersTable.id, { onDelete: "cascade" }),
  inApp: boolean("in_app").notNull().default(true),
  email: boolean("email").notNull().default(true),
  events: jsonb("events").notNull().default(["new_lead", "lead_change", "guide_change", "form_submission"]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const assistantNotificationsTable = pgTable("assistant_notifications", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  eventKey: text("event_key").notNull(),
  permission: text("permission").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  url: text("url").notNull(),
  readAt: timestamp("read_at", { withTimezone: true }),
  emailStatus: text("email_status").notNull().default("DISABLED"),
  emailAttempts: integer("email_attempts").notNull().default(0),
  nextEmailAttemptAt: timestamp("next_email_attempt_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [
  uniqueIndex("assistant_notifications_event_idx").on(t.userId, t.eventKey),
  index("assistant_notifications_user_idx").on(t.userId, t.createdAt),
]);
export const insertAssistantConversationSchema = createInsertSchema(assistantConversationsTable);
export const insertAssistantMessageSchema = createInsertSchema(assistantMessagesTable);
export const insertAssistantActionSchema = createInsertSchema(assistantActionsTable);
export const insertAssistantPreferenceSchema = createInsertSchema(assistantPreferencesTable);
export const insertAssistantNotificationSchema = createInsertSchema(assistantNotificationsTable);
export const assistantCallNotesTable = pgTable("assistant_call_notes", {
  id: text("id").primaryKey(),
  conversationId: text("conversation_id").notNull().references(() => assistantConversationsTable.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  leadId: text("lead_id").references(() => leadsTable.id, { onDelete: "cascade" }),
  contactId: text("contact_id").references(() => contactsTable.id, { onDelete: "cascade" }),
  requestId: text("request_id").notNull(),
  body: text("body").notNull(),
  actorName: text("actor_name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [uniqueIndex("assistant_call_notes_request_idx").on(t.conversationId, t.requestId)]);
