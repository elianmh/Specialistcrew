import { Router } from "express";
import { db, contactsTable, leadsTable, contactGroupsTable, contactGroupMembersTable } from "@workspace/db";
import { eq, or, desc, and, ne } from "drizzle-orm";
import { randomUUID } from "crypto";
import { requireAuth, requireAdmin, requirePermission } from "../middleware/auth";

const SOURCES = ["MANUAL", "LEAD", "FORM", "IMPORT"] as const;

const router = Router();
router.use(requireAuth);
router.use(requireAdmin);
router.use(requirePermission("contacts"));

/* ── Helpers ── */

/** Upsert a contact from lead data. Matches on email OR phone. */
export async function upsertContactFromLead(lead: {
  id: string; name: string; email: string | null; phone: string | null;
  company: string | null; source: string; tags: string; notes: string | null;
  stage: string;
}) {
  // Build OR condition for match — only if at least one identifier exists
  const conditions = [];
  if (lead.email)  conditions.push(eq(contactsTable.email, lead.email));
  if (lead.phone)  conditions.push(eq(contactsTable.phone, lead.phone));

  const existing = conditions.length > 0
    ? await db.query.contactsTable.findFirst({ where: or(...conditions) })
    : null;

  const isWon = lead.stage === "WON";

  if (existing) {
    await db.update(contactsTable).set({
      name:    lead.name,
      company: lead.company ?? existing.company,
      leadId:  existing.leadId ?? lead.id,
      isClient: existing.isClient || isWon,
      clientSince: isWon && !existing.isClient ? new Date() : existing.clientSince,
      updatedAt: new Date(),
    }).where(eq(contactsTable.id, existing.id));
    return existing.id;
  } else {
    const id = randomUUID();
    await db.insert(contactsTable).values({
      id,
      name:    lead.name,
      email:   lead.email ?? null,
      phone:   lead.phone ?? null,
      company: lead.company ?? null,
      source:  "LEAD",
      tags:    lead.tags ?? "",
      notes:   lead.notes ?? "",
      leadId:  lead.id,
      isClient: isWon,
      clientSince: isWon ? new Date() : null,
    });
    return id;
  }
}

/* ── List ── */
router.get("/", async (req, res) => {
  try {
    const contacts = await db.query.contactsTable.findMany({
      orderBy: (c, { desc }) => [desc(c.createdAt)],
    });
    res.json({ contacts });
  } catch (err) {
    req.log.error({ err }, "list contacts error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Duplicates — contacts sharing email or phone ── */
router.get("/duplicates", async (req, res) => {
  try {
    const all = await db.query.contactsTable.findMany();
    const groups: Record<string, string[]> = {};

    for (const c of all) {
      if (c.email) {
        const k = `email:${c.email.toLowerCase()}`;
        groups[k] = [...(groups[k] || []), c.id];
      }
      if (c.phone) {
        const k = `phone:${c.phone.replace(/\D/g, "")}`;
        groups[k] = [...(groups[k] || []), c.id];
      }
    }

    // Keep only groups with more than one contact
    const dupIds = new Set<string>();
    const duplicateGroups: { key: string; ids: string[] }[] = [];
    for (const [key, ids] of Object.entries(groups)) {
      if (ids.length > 1) {
        duplicateGroups.push({ key, ids });
        ids.forEach(id => dupIds.add(id));
      }
    }

    res.json({ duplicateIds: [...dupIds], groups: duplicateGroups });
  } catch (err) {
    req.log.error({ err }, "duplicates error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Export CSV ── */
router.get("/export.csv", async (req, res) => {
  try {
    const ids = (req.query.ids as string | undefined)?.split(",").filter(Boolean);
    const contacts = ids?.length
      ? await db.query.contactsTable.findMany({ where: (c) => or(...ids.map(id => eq(c.id, id))) })
      : await db.query.contactsTable.findMany({ orderBy: (c, { desc }) => [desc(c.createdAt)] });

    const header = "id,name,email,phone,company,source,tags,notes,isClient,createdAt\n";
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = contacts.map(c =>
      [c.id, c.name, c.email, c.phone, c.company, c.source, c.tags, c.notes, c.isClient, c.createdAt.toISOString()]
        .map(esc).join(",")
    ).join("\n");

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=\"contacts.csv\"");
    res.send(header + rows);
  } catch (err) {
    req.log.error({ err }, "export contacts error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Import (JSON array of contacts with optional customFields) ── */
router.post("/import", async (req, res) => {
  const groupId: string | null = Array.isArray(req.body) ? null : (req.body.groupId || null);
  const rows: {
    name?: string; email?: string; phone?: string; company?: string;
    tags?: string; notes?: string; source?: string; customFields?: string;
  }[] = Array.isArray(req.body) ? req.body : req.body.contacts || [];

  if (!rows.length) { res.status(400).json({ error: "No contacts provided" }); return; }

  const created: string[] = [];
  const skipped: string[] = [];

  for (const row of rows) {
    if (!row.name?.trim()) continue;
    const conditions = [];
    if (row.email) conditions.push(eq(contactsTable.email, row.email));
    if (row.phone) conditions.push(eq(contactsTable.phone, row.phone));
    const dupe = conditions.length
      ? await db.query.contactsTable.findFirst({ where: or(...conditions) })
      : null;
    if (dupe) { skipped.push(dupe.id); continue; }
    const id = randomUUID();
    // Validate customFields JSON if provided
    let customFields = "{}";
    if (row.customFields) {
      try { JSON.parse(row.customFields); customFields = row.customFields; } catch { /* ignore bad JSON */ }
    }
    const finalSource: typeof SOURCES[number] = (row.source && (SOURCES as readonly string[]).includes(row.source))
      ? (row.source as typeof SOURCES[number]) : "IMPORT";
    await db.insert(contactsTable).values({
      id, name: row.name.trim(), email: row.email || null, phone: row.phone || null,
      company: row.company || null, source: finalSource,
      tags: row.tags || "", notes: row.notes || "", customFields,
    });
    created.push(id);
  }

  // Auto-assign to group if one was active during import
  if (groupId && created.length) {
    await db.insert(contactGroupMembersTable)
      .values(created.map(cId => ({ groupId, contactId: cId })))
      .onConflictDoNothing();
  }

  res.json({ created: created.length, skipped: skipped.length });
});

/* ── Bulk Delete ── */
router.delete("/bulk", async (req, res) => {
  const { ids } = req.body as { ids: string[] };
  if (!Array.isArray(ids) || !ids.length) { res.status(400).json({ error: "No IDs provided" }); return; }
  try {
    // Remove from groups first (cascade handles it, but be explicit)
    await db.delete(contactGroupMembersTable).where(or(...ids.map(id => eq(contactGroupMembersTable.contactId, id))));
    await db.delete(contactsTable).where(or(...ids.map(id => eq(contactsTable.id, id))));
    res.json({ deleted: ids.length });
  } catch (err) {
    req.log.error({ err }, "bulk delete error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Groups ── */
router.get("/groups", async (req, res) => {
  try {
    const groups = await db.query.contactGroupsTable.findMany({ orderBy: (g, { asc }) => [asc(g.position), asc(g.name)] });
    const allMembers = await db.query.contactGroupMembersTable.findMany();
    const members: Record<string, string[]> = {};
    for (const m of allMembers) {
      if (!members[m.groupId]) members[m.groupId] = [];
      members[m.groupId].push(m.contactId);
    }
    res.json({ groups, members });
  } catch (err) {
    req.log.error({ err }, "list groups error");
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/groups", async (req, res) => {
  const { name, parentId } = req.body;
  if (!name?.trim()) { res.status(400).json({ error: "Name required" }); return; }
  try {
    const id = randomUUID();
    await db.insert(contactGroupsTable).values({ id, name: name.trim(), parentId: parentId || null });
    const group = await db.query.contactGroupsTable.findFirst({ where: eq(contactGroupsTable.id, id) });
    res.status(201).json({ group });
  } catch (err) {
    req.log.error({ err }, "create group error");
    res.status(500).json({ error: "Server error" });
  }
});

router.patch("/groups/:gid", async (req, res) => {
  const { gid } = req.params;
  const { name, parentId } = req.body;
  try {
    const updates: Record<string, unknown> = {};
    if (name     !== undefined) updates.name     = name;
    if (parentId !== undefined) updates.parentId = parentId || null;
    await db.update(contactGroupsTable).set(updates).where(eq(contactGroupsTable.id, gid));
    const group = await db.query.contactGroupsTable.findFirst({ where: eq(contactGroupsTable.id, gid) });
    if (!group) { res.status(404).json({ error: "Not found" }); return; }
    res.json({ group });
  } catch (err) {
    req.log.error({ err }, "update group error");
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/groups/:gid", async (req, res) => {
  const { gid } = req.params;
  try {
    // Orphan child groups to root
    await db.update(contactGroupsTable).set({ parentId: null }).where(eq(contactGroupsTable.parentId, gid));
    await db.delete(contactGroupsTable).where(eq(contactGroupsTable.id, gid));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "delete group error");
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/groups/:gid/members", async (req, res) => {
  const { gid } = req.params;
  const { contactIds } = req.body as { contactIds: string[] };
  if (!Array.isArray(contactIds) || !contactIds.length) { res.status(400).json({ error: "No contactIds" }); return; }
  try {
    const existing = await db.query.contactGroupMembersTable.findMany({ where: eq(contactGroupMembersTable.groupId, gid) });
    const existingSet = new Set(existing.map(m => m.contactId));
    const toInsert = contactIds.filter(id => !existingSet.has(id));
    if (toInsert.length) {
      await db.insert(contactGroupMembersTable).values(toInsert.map(contactId => ({ groupId: gid, contactId })));
    }
    res.json({ added: toInsert.length, alreadyPresent: contactIds.length - toInsert.length });
  } catch (err) {
    req.log.error({ err }, "add group members error");
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/groups/:gid/members", async (req, res) => {
  const { gid } = req.params;
  const { contactIds } = req.body as { contactIds: string[] };
  if (!Array.isArray(contactIds) || !contactIds.length) { res.status(400).json({ error: "No contactIds" }); return; }
  try {
    await db.delete(contactGroupMembersTable).where(
      and(eq(contactGroupMembersTable.groupId, gid), or(...contactIds.map(id => eq(contactGroupMembersTable.contactId, id))))
    );
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "remove group members error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Create ── */
router.post("/", async (req, res) => {
  const { name, email, phone, company, source, tags, notes, customFields } = req.body;
  if (!name?.trim()) { res.status(400).json({ error: "Name is required" }); return; }
  const finalSource = SOURCES.includes(source) ? source : "MANUAL";
  try {
    const id = randomUUID();
    await db.insert(contactsTable).values({
      id, name: name.trim(), email: email || null, phone: phone || null,
      company: company || null, source: finalSource,
      tags: tags || "", notes: notes || "", customFields: customFields || "{}",
    });
    const contact = await db.query.contactsTable.findFirst({ where: eq(contactsTable.id, id) });
    res.status(201).json({ contact });
  } catch (err) {
    req.log.error({ err }, "create contact error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Update ── */
router.patch("/:id", async (req, res) => {
  const { id } = req.params;
  const { name, email, phone, company, tags, notes, customFields, isClient } = req.body;
  try {
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (name        !== undefined) updates.name        = name;
    if (email       !== undefined) updates.email       = email;
    if (phone       !== undefined) updates.phone       = phone;
    if (company     !== undefined) updates.company     = company;
    if (tags        !== undefined) updates.tags        = tags;
    if (notes       !== undefined) updates.notes       = notes;
    if (customFields!== undefined) updates.customFields= customFields;
    if (isClient    !== undefined) {
      updates.isClient = isClient;
      if (isClient) updates.clientSince = new Date();
    }
    await db.update(contactsTable).set(updates).where(eq(contactsTable.id, id));
    const contact = await db.query.contactsTable.findFirst({ where: eq(contactsTable.id, id) });
    if (!contact) { res.status(404).json({ error: "Contact not found" }); return; }
    res.json({ contact });
  } catch (err) {
    req.log.error({ err }, "update contact error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Convert to Lead ── */
router.post("/:id/to-lead", async (req, res) => {
  const { id } = req.params;
  try {
    const contact = await db.query.contactsTable.findFirst({ where: eq(contactsTable.id, id) });
    if (!contact) { res.status(404).json({ error: "Contact not found" }); return; }

    // If already linked to a lead, return that lead
    if (contact.leadId) {
      const existing = await db.query.leadsTable.findFirst({ where: eq(leadsTable.id, contact.leadId) });
      if (existing) { res.json({ lead: existing, alreadyExists: true }); return; }
    }

    const leadId = randomUUID();
    await db.insert(leadsTable).values({
      id: leadId, name: contact.name,
      email: contact.email ?? null, phone: contact.phone ?? null,
      company: contact.company ?? null, opportunityName: "",
      value: "0", status: "OPEN", source: "MANUAL", stage: "NEW",
      notes: contact.notes ?? "", service: "", budget: "", timeframe: "",
      tags: contact.tags ?? "", customFields: contact.customFields ?? "{}",
    });
    // Link contact back to lead
    await db.update(contactsTable).set({ leadId, updatedAt: new Date() }).where(eq(contactsTable.id, id));
    const lead = await db.query.leadsTable.findFirst({ where: eq(leadsTable.id, leadId) });
    res.status(201).json({ lead });
  } catch (err) {
    req.log.error({ err }, "contact to-lead error");
    res.status(500).json({ error: "Server error" });
  }
});

/* ── Delete ── */
router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await db.delete(contactsTable).where(eq(contactsTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "delete contact error");
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
