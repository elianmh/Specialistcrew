import { Router } from "express";
import { db, leadsTable } from "@workspace/db";
import { randomUUID } from "crypto";

// Public, unauthenticated endpoint for advertising landing pages / ad campaigns
// to submit new leads directly into the pipeline (source = ADVERTISING).
const router = Router();

const ALLOWED_SOURCES = ["ADVERTISING", "FORM", "REFERRAL", "OTHER"] as const;

router.post("/", async (req, res) => {
  const { name, email, phone, notes, service, budget, timeframe, source, opportunityName } = req.body;
  if (!name || typeof name !== "string" || !name.trim()) {
    res.status(400).json({ error: "Name is required" });
    return;
  }
  const finalSource = ALLOWED_SOURCES.includes(source) ? source : "FORM";

  try {
    const id = randomUUID();
    await db.insert(leadsTable).values({
      id,
      name:            name.trim(),
      email:           email           || null,
      phone:           phone           || null,
      company:         null,
      opportunityName: opportunityName || (service ? `${name.trim()} – ${service}` : ""),
      value:           "0",
      status:          "OPEN",
      notes:           notes           || "",
      service:         service         || "",
      budget:          budget          || "",
      timeframe:       timeframe       || "",
      tags:            "",
      customFields:    "{}",
      source:          finalSource,
      stage:           "NEW",
    });
    res.status(201).json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "public lead capture error");
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
