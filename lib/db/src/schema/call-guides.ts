import { pgTable, text, integer, boolean, jsonb, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { leadsTable, contactsTable } from "./users";

export const callGuidesTable = pgTable("call_guides", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  service: text("service").notNull(),
  description: text("description").notNull().default(""),
  steps: jsonb("steps").notNull(),
  priceOptions: jsonb("price_options").notNull(),
  archived: boolean("archived").notNull().default(false),
  revision: integer("revision").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const callSessionsTable = pgTable("call_sessions", {
  id: text("id").primaryKey(),
  leadId: text("lead_id").notNull().references(() => leadsTable.id, { onDelete: "cascade" }),
  guideId: text("guide_id").notNull().references(() => callGuidesTable.id),
  snapshot: jsonb("snapshot").notNull(),
  data: jsonb("data").notNull(),
  status: text("status").notNull().default("DRAFT"),
  revision: integer("revision").notNull().default(1),
  actorId: text("actor_id"),
  actorName: text("actor_name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [index("call_sessions_lead_idx").on(table.leadId)]);

export const insertCallGuideSchema = createInsertSchema(callGuidesTable).omit({ createdAt: true, updatedAt: true });
export const contactCallSessionsTable = pgTable("contact_call_sessions", {
  id: text("id").primaryKey(),
  contactId: text("contact_id").notNull().references(() => contactsTable.id, { onDelete: "cascade" }),
  guideId: text("guide_id").notNull().references(() => callGuidesTable.id),
  snapshot: jsonb("snapshot").notNull(),
  data: jsonb("data").notNull(),
  status: text("status").notNull().default("DRAFT"),
  revision: integer("revision").notNull().default(1),
  actorId: text("actor_id"),
  actorName: text("actor_name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [index("contact_call_sessions_contact_idx").on(table.contactId)]);
export const insertCallSessionSchema = createInsertSchema(callSessionsTable).omit({ createdAt: true, updatedAt: true });
export type InsertCallGuide = z.infer<typeof insertCallGuideSchema>;
export type InsertCallSession = z.infer<typeof insertCallSessionSchema>;
