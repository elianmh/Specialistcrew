import { Router } from "express";
import { db, leadsTable } from "@workspace/db";
import { randomUUID } from "crypto";

// Public, unauthenticated endpoint for advertising landing pages / ad campaigns
// to submit new leads directly into the pipeline (source = ADVERTISING).
const router = Router();

router.post("/", async (req, res) => {
  const { name, email, phone, notes, service, budget, timeframe } = req.body;
  if (!name || typeof name !== "string" || !name.trim()) {
    res.status(400).json({ error: "El nombre es requerido" });
    return;
  }

  try {
    const id = randomUUID();
    await db.insert(leadsTable).values({
      id,
      name: name.trim(),
      email: email || null,
      phone: phone || null,
      company: null,
      notes: notes || "",
      service: service || "",
      budget: budget || "",
      timeframe: timeframe || "",
      source: "ADVERTISING",
      stage: "NEW",
    });
    res.status(201).json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "public lead capture error");
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
