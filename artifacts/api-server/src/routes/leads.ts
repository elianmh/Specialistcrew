import { Router } from "express";
import { db, leadsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { randomUUID } from "crypto";
import { requireAuth, requireAdmin } from "../middleware/auth";

const STAGES = ["NEW", "CONTACTED", "QUALIFIED", "WON", "LOST"] as const;
const SOURCES = ["MANUAL", "ADVERTISING"] as const;

const router = Router();

router.use(requireAuth);
router.use(requireAdmin);

router.get("/", async (req, res) => {
  try {
    const leads = await db.query.leadsTable.findMany({
      orderBy: (l, { desc }) => [desc(l.createdAt)],
    });
    res.json({ leads });
  } catch (err) {
    req.log.error({ err }, "list leads error");
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/", async (req, res) => {
  const { name, email, phone, company, notes, source } = req.body;
  if (!name || typeof name !== "string" || !name.trim()) {
    res.status(400).json({ error: "El nombre es requerido" });
    return;
  }
  const finalSource = SOURCES.includes(source) ? source : "MANUAL";

  try {
    const id = randomUUID();
    await db.insert(leadsTable).values({
      id,
      name: name.trim(),
      email: email || null,
      phone: phone || null,
      company: company || null,
      notes: notes || "",
      source: finalSource,
      stage: "NEW",
    });
    const lead = await db.query.leadsTable.findFirst({ where: eq(leadsTable.id, id) });
    res.status(201).json({ lead });
  } catch (err) {
    req.log.error({ err }, "create lead error");
    res.status(500).json({ error: "Server error" });
  }
});

router.patch("/:id", async (req, res) => {
  const { id } = req.params;
  const { name, email, phone, company, notes, stage } = req.body;

  if (stage !== undefined && !STAGES.includes(stage)) {
    res.status(400).json({ error: "Etapa inválida" });
    return;
  }

  try {
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (name !== undefined) updates.name = name;
    if (email !== undefined) updates.email = email;
    if (phone !== undefined) updates.phone = phone;
    if (company !== undefined) updates.company = company;
    if (notes !== undefined) updates.notes = notes;
    if (stage !== undefined) updates.stage = stage;

    await db.update(leadsTable).set(updates).where(eq(leadsTable.id, id));
    const lead = await db.query.leadsTable.findFirst({ where: eq(leadsTable.id, id) });
    if (!lead) {
      res.status(404).json({ error: "Cliente no encontrado" });
      return;
    }
    res.json({ lead });
  } catch (err) {
    req.log.error({ err }, "update lead error");
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await db.delete(leadsTable).where(eq(leadsTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "delete lead error");
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
