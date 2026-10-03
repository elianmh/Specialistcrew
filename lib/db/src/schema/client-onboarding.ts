import { pgTable, text, timestamp, jsonb, integer, boolean, primaryKey } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { usersTable } from "./users";

export const clientFormsTable = pgTable("client_forms", {
  id: text("id").primaryKey(),
  definition: jsonb("definition").notNull().$type<Record<string, unknown>>(),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdBy: text("created_by").references(() => usersTable.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const clientInvitationsTable = pgTable("client_invitations", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  companyName: text("company_name").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  createdBy: text("created_by").notNull().references(() => usersTable.id),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  acceptedBy: text("accepted_by").references(() => usersTable.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  formDefinition: jsonb("form_definition").$type<Record<string, unknown>>(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  firstOpenedAt: timestamp("first_opened_at", { withTimezone: true }),
  lastOpenedAt: timestamp("last_opened_at", { withTimezone: true }),
  openCount: integer("open_count").notNull().default(0),
  startedAt: timestamp("started_at", { withTimezone: true }),
  trackingEnabled: boolean("tracking_enabled").notNull().default(false),
  claimedBy: text("claimed_by").references(() => usersTable.id),
  claimedAt: timestamp("claimed_at", { withTimezone: true }),
});

export const clientCompanyProfilesTable = pgTable("client_company_profiles", {
  userId: text("user_id").primaryKey().references(() => usersTable.id, { onDelete: "cascade" }),
  invitationId: text("invitation_id").notNull().references(() => clientInvitationsTable.id),
  companyName: text("company_name").notNull(),
  information: jsonb("information").notNull().$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  formDefinition: jsonb("form_definition").$type<Record<string, unknown>>(),
  answers: jsonb("answers").notNull().default({}).$type<Record<string, unknown>>(),
});

export const insertClientInvitationSchema = createInsertSchema(clientInvitationsTable);
export const clientEstimateResponsesTable = pgTable("client_estimate_responses", {
  invitationId: text("invitation_id").notNull().references(() => clientInvitationsTable.id),
  userId: text("user_id").notNull().references(() => usersTable.id),
  name: text("name").notNull(),
  email: text("email").notNull(),
  answers: jsonb("answers").notNull().default({}).$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
}, table => [primaryKey({ columns: [table.invitationId, table.userId] })]);

export const clientFormEmailJobsTable = pgTable("client_form_email_jobs", {
  id: text("id").primaryKey(),
  invitationId: text("invitation_id").notNull().references(() => clientInvitationsTable.id),
  recipientKind: text("recipient_kind").notNull().$type<"owner" | "prospect">(),
  recipient: text("recipient").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  reviewUrl: text("review_url"),
  attempts: integer("attempts").notNull().default(0),
  nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull().defaultNow(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  failedAt: timestamp("failed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertClientFormSchema = createInsertSchema(clientFormsTable);
export const insertClientCompanyProfileSchema = createInsertSchema(clientCompanyProfilesTable);
export type ClientInvitation = typeof clientInvitationsTable.$inferSelect;
export type ClientCompanyProfile = typeof clientCompanyProfilesTable.$inferSelect;