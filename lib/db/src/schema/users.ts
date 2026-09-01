import { pgTable, text, timestamp, boolean, integer, primaryKey } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").unique().notNull(),
  name: text("name"),
  passwordHash: text("password_hash"),
  clerkId: text("clerk_id").unique(),
  role: text("role").notNull().default("USER"),
  permissions: text("permissions").notNull().default("[]"),
  active: boolean("active").notNull().default(true),
  lastSigninNotifiedAt: timestamp("last_signin_notified_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const projectsTable = pgTable("projects", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const tasksTable = pgTable("tasks", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  completed: boolean("completed").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const chatsTable = pgTable("chats", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  title: text("title").default("New Idea"),
  messages: text("messages").notNull().default("[]"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const usersRelations = relations(usersTable, ({ many }) => ({
  projects: many(projectsTable),
  chats: many(chatsTable),
}));

export const projectsRelations = relations(projectsTable, ({ one, many }) => ({
  user: one(usersTable, { fields: [projectsTable.userId], references: [usersTable.id] }),
  tasks: many(tasksTable),
}));

export const tasksRelations = relations(tasksTable, ({ one }) => ({
  project: one(projectsTable, { fields: [tasksTable.projectId], references: [projectsTable.id] }),
}));

export const chatsRelations = relations(chatsTable, ({ one }) => ({
  user: one(usersTable, { fields: [chatsTable.userId], references: [usersTable.id] }),
}));

// Mobile session tokens (additive — does not affect web cookie auth)
export const mobileSessionsTable = pgTable("mobile_sessions", {
  token: text("token").primaryKey(),
  userId: text("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
});

export const mobileSessionsRelations = relations(mobileSessionsTable, ({ one }) => ({
  user: one(usersTable, { fields: [mobileSessionsTable.userId], references: [usersTable.id] }),
}));

// Client pipeline / CRM leads (additive — independent of portal users table)
// stage:  'NEW' | 'CONTACTED' | 'QUALIFIED' | 'WON' | 'LOST'
// source: 'MANUAL' | 'ADVERTISING' | 'FORM' | 'PROJECT_REQUEST' | 'REFERRAL' | 'OTHER'
// status: 'OPEN' | 'WON' | 'LOST'
export const leadsTable = pgTable("leads", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  company: text("company"),
  opportunityName: text("opportunity_name").notNull().default(""),
  value: text("value").notNull().default("0"),
  status: text("status").notNull().default("OPEN"),
  source: text("source").notNull().default("MANUAL"),
  stage: text("stage").notNull().default("NEW"),
  notes: text("notes").default(""),
  service: text("service").default(""),
  budget: text("budget").default(""),
  timeframe: text("timeframe").default(""),
  tags: text("tags").notNull().default(""),
  customFields: text("custom_fields").notNull().default("{}"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Project requests submitted by portal clients
// status: 'PENDING' | 'REVIEWED' | 'APPROVED' | 'REJECTED'
export const projectRequestsTable = pgTable("project_requests", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  type: text("type").notNull().default("other"),
  description: text("description").notNull().default(""),
  budget: text("budget").default(""),
  timeline: text("timeline").default(""),
  status: text("status").notNull().default("PENDING"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const projectRequestsRelations = relations(projectRequestsTable, ({ one }) => ({
  user: one(usersTable, { fields: [projectRequestsTable.userId], references: [usersTable.id] }),
}));

export type ProjectRequest = typeof projectRequestsTable.$inferSelect;
export const insertProjectRequestSchema = createInsertSchema(projectRequestsTable).omit({ createdAt: true });

// Invoices — admin-created, can be linked to a portal user or standalone
// status: 'DRAFT' | 'SENT' | 'PAID' | 'OVERDUE'
export const invoicesTable = pgTable("invoices", {
  id: text("id").primaryKey(),
  userId: text("user_id").references(() => usersTable.id, { onDelete: "set null" }),
  clientName: text("client_name").notNull(),
  clientEmail: text("client_email").default(""),
  title: text("title").notNull(),
  amount: text("amount").notNull().default("0"),
  currency: text("currency").notNull().default("USD"),
  status: text("status").notNull().default("DRAFT"),
  dueDate: text("due_date").default(""),
  notes: text("notes").default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const invoicesRelations = relations(invoicesTable, ({ one }) => ({
  user: one(usersTable, { fields: [invoicesTable.userId], references: [usersTable.id] }),
}));

// Portfolio items — admin-managed showcase of Replit projects or external work
export const portfolioTable = pgTable("portfolio", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").default(""),
  url: text("url").notNull(),
  imageUrl: text("image_url").default(""),
  category: text("category").default(""),
  tags: text("tags").default(""),
  featured: boolean("featured").notNull().default(false),
  active: boolean("active").notNull().default(true),
  // 'draft' = visible only in admin | 'published' = visible on public site
  status: text("status").notNull().default("published"),
  videoUrl: text("video_url").default(""),
  sortOrder: text("sort_order").default("0"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type PortfolioItem = typeof portfolioTable.$inferSelect;
export const insertPortfolioSchema = createInsertSchema(portfolioTable).omit({ createdAt: true });

// Admin-managed FAQ content items shown on the /faq page
// category groups items into accordion sections
export const faqItemsTable = pgTable("faq_items", {
  id: text("id").primaryKey(),
  category: text("category").notNull(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  sortOrder: text("sort_order").notNull().default("0"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  // updatedAt is set on every create/edit/visibility change so sitemap can reflect edits
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type FaqItem = typeof faqItemsTable.$inferSelect;
export const insertFaqItemSchema = createInsertSchema(faqItemsTable).omit({ createdAt: true, updatedAt: true });

// Tracks the last time any write (create / edit / delete) occurred in a content section.
// The sitemap queries this table so even deletions advance the section's lastmod date.
// section: 'faq' | 'portfolio' (expandable)
export const sitemapTimestampsTable = pgTable("sitemap_timestamps", {
  section:      text("section").primaryKey(),
  lastModified: timestamp("last_modified").defaultNow().notNull(),
});

// FAQ questions — submitted by public visitors, answered by admin
// status: 'PENDING' | 'ANSWERED'
export const faqQuestionsTable = pgTable("faq_questions", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").default(""),
  question: text("question").notNull(),
  answer: text("answer").default(""),
  status: text("status").notNull().default("PENDING"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  answeredAt: timestamp("answered_at"),
});

export type FaqQuestion = typeof faqQuestionsTable.$inferSelect;
export const insertFaqQuestionSchema = createInsertSchema(faqQuestionsTable).omit({ createdAt: true, answeredAt: true });

// ── Visitor tracking (first-party analytics) ─────────────────────────────────
// One row per unique device (visitorId = localStorage UUID "sc_vid").
// userId / userEmail are set when the visitor submits a form and is identified.
export const visitorSessionsTable = pgTable("visitor_sessions", {
  id:          text("id").primaryKey(),
  visitorId:   text("visitor_id").notNull().unique(),
  ip:          text("ip"),
  userAgent:   text("user_agent"),
  device:      text("device"),             // mobile | tablet | desktop
  referrer:    text("referrer"),
  utmSource:   text("utm_source"),
  utmMedium:   text("utm_medium"),
  utmCampaign: text("utm_campaign"),
  userEmail:   text("user_email"),         // populated when visitor identifies
  userName:    text("user_name"),
  firstSeen:   timestamp("first_seen").defaultNow().notNull(),
  lastSeen:    timestamp("last_seen").defaultNow().notNull(),
  pageViews:   integer("page_views").notNull().default(0),
  totalEvents: integer("total_events").notNull().default(0),
});

// One row per tracked action (page_view, cta_click, form_submit, …).
export const visitorEventsTable = pgTable("visitor_events", {
  id:        text("id").primaryKey(),
  visitorId: text("visitor_id").notNull(),
  event:     text("event").notNull(),
  page:      text("page").notNull().default("/"),
  props:     text("props").default("{}"),  // JSON string
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type VisitorSession = typeof visitorSessionsTable.$inferSelect;
export type VisitorEvent   = typeof visitorEventsTable.$inferSelect;

// ── Pipeline stages (admin-configurable kanban columns) ──────────────────────
export const pipelineStagesTable = pgTable("pipeline_stages", {
  id:        text("id").primaryKey(),
  label:     text("label").notNull(),
  color:     text("color").notNull().default("#6b7280"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type PipelineStage = typeof pipelineStagesTable.$inferSelect;

// ── Lead activity log ─────────────────────────────────────────────────────────
// event: 'created' | 'stage_changed' | 'field_updated' | 'note_added'
// field: the field that changed (null for 'created')
// oldValue / newValue: string representations of old and new values
export const leadActivitiesTable = pgTable("lead_activities", {
  id:        text("id").primaryKey(),
  leadId:    text("lead_id").notNull().references(() => leadsTable.id, { onDelete: "cascade" }),
  event:     text("event").notNull(),       // created | stage_changed | field_updated | note_added
  field:     text("field"),                 // e.g. "stage", "name", "value", …
  oldValue:  text("old_value"),
  newValue:  text("new_value"),
  actorId:   text("actor_id"),              // userId of the admin who made the change
  actorName: text("actor_name"),            // denormalised display name for fast reads
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type LeadActivity = typeof leadActivitiesTable.$inferSelect;

// ── Admin audit log ───────────────────────────────────────────────────────────
// Records successful write actions performed inside the admin panel.
export const adminAuditLogsTable = pgTable("admin_audit_logs", {
  id:         text("id").primaryKey(),
  actorId:    text("actor_id").references(() => usersTable.id, { onDelete: "set null" }),
  actorName:  text("actor_name"),
  actorEmail: text("actor_email"),
  action:     text("action").notNull(),
  method:     text("method").notNull(),
  path:       text("path").notNull(),
  details:    text("details").notNull().default("{}"),
  createdAt:  timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type AdminAuditLog = typeof adminAuditLogsTable.$inferSelect;

// ── Contacts (CRM address book) ───────────────────────────────────────────────
// source: 'MANUAL' | 'LEAD' | 'FORM' | 'IMPORT'
// isClient is set true when a linked lead reaches WON stage
export const contactsTable = pgTable("contacts", {
  id:          text("id").primaryKey(),
  name:        text("name").notNull(),
  email:       text("email"),
  phone:       text("phone"),
  company:     text("company"),
  source:      text("source").notNull().default("MANUAL"),
  tags:        text("tags").notNull().default(""),
  notes:       text("notes").default(""),
  customFields:text("custom_fields").notNull().default("{}"),
  leadId:      text("lead_id"),              // linked lead (if any)
  isClient:    boolean("is_client").notNull().default(false),
  clientSince: timestamp("client_since"),
  createdAt:   timestamp("created_at").defaultNow().notNull(),
  updatedAt:   timestamp("updated_at").defaultNow().notNull(),
});

export type Contact = typeof contactsTable.$inferSelect;

// ── Contact Groups (folder tree for the address book) ─────────────────────────
export const contactGroupsTable = pgTable("contact_groups", {
  id:        text("id").primaryKey(),
  name:      text("name").notNull(),
  parentId:  text("parent_id"),
  position:  integer("position").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const contactGroupMembersTable = pgTable("contact_group_members", {
  groupId:   text("group_id").notNull().references(() => contactGroupsTable.id, { onDelete: "cascade" }),
  contactId: text("contact_id").notNull().references(() => contactsTable.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.groupId, t.contactId] })]);

export type ContactGroup = typeof contactGroupsTable.$inferSelect;
export type ContactGroupMember = typeof contactGroupMembersTable.$inferSelect;

export const insertUserSchema = createInsertSchema(usersTable).omit({ createdAt: true });
export const insertProjectSchema = createInsertSchema(projectsTable).omit({ createdAt: true });
export const insertTaskSchema = createInsertSchema(tasksTable).omit({ createdAt: true });
export const insertChatSchema = createInsertSchema(chatsTable).omit({ createdAt: true });
export const insertLeadSchema = createInsertSchema(leadsTable).omit({ createdAt: true, updatedAt: true });

export type User = typeof usersTable.$inferSelect;
export type Project = typeof projectsTable.$inferSelect;
export type Task = typeof tasksTable.$inferSelect;
export type Chat = typeof chatsTable.$inferSelect;
export type Lead = typeof leadsTable.$inferSelect;

/* ── Digital Business Card ─────────────────────────────────── */
export const businessCardTable = pgTable("business_card", {
  id:               text("id").primaryKey().default("default"),
  userId:           text("user_id").references(() => usersTable.id, { onDelete: "cascade" }).unique(),
  name:             text("name").notNull().default(""),
  title:            text("title").notNull().default(""),
  company:          text("company").notNull().default(""),
  tagline:          text("tagline").notNull().default(""),
  tags:             text("tags").notNull().default("[]"),
  profileImage:     text("profile_image"),
  bannerImage:      text("banner_image"),
  bannerColor:      text("banner_color").notNull().default("#FF3C00"),
  accentColor:      text("accent_color").notNull().default("#FF3C00"),
  slug:             text("slug").notNull().default("me").unique(),
  links:            text("links").notNull().default("[]"),
  profilePhotoSize: integer("profile_photo_size").notNull().default(92),
  bannerBgColor:    text("banner_bg_color").notNull().default("#000000"),
  bannerPositionX:  integer("banner_position_x").notNull().default(50),
  bannerPositionY:  integer("banner_position_y").notNull().default(50),
  updatedAt:        timestamp("updated_at").defaultNow().notNull(),
});

export type BusinessCard = typeof businessCardTable.$inferSelect;

// Meta Ads Results — admin-editable campaign performance rows
export const metaAdsResultsTable = pgTable("meta_ads_results", {
  id:          text("id").primaryKey(),
  sector:      text("sector").notNull(),
  reach:       text("reach").notNull().default(""),
  impressions: text("impressions").notNull().default(""),
  clicks:      text("clicks").notNull().default(""),
  ctr:         text("ctr").notNull().default(""),
  conversions: text("conversions").notNull().default(""),
  spend:       text("spend").notNull().default(""),
  imageUrl:    text("image_url").default(""),
  sortOrder:   integer("sort_order").notNull().default(0),
  createdAt:   timestamp("created_at").defaultNow().notNull(),
});
export type MetaAdsResult = typeof metaAdsResultsTable.$inferSelect;

/* ── App settings (single row, id = "default") ── */
export const appSettingsTable = pgTable("app_settings", {
  id:            text("id").primaryKey().default("default"),
  notifySignup:  boolean("notify_signup").notNull().default(true),
  notifySignin:  boolean("notify_signin").notNull().default(false),
  adminEmail:    text("admin_email").notNull().default("elianmh21@gmail.com"),
  updatedAt:     timestamp("updated_at").defaultNow().notNull(),
});
export type AppSettings = typeof appSettingsTable.$inferSelect;
