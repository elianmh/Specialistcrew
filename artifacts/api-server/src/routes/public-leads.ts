import { Router } from "express";
import { db, leadsTable } from "@workspace/db";
import { randomUUID } from "crypto";

// Public, unauthenticated endpoint for advertising landing pages / ad campaigns
// to submit new leads directly into the pipeline (source = ADVERTISING).
const router = Router();

const ALLOWED_SOURCES = ["ADVERTISING", "FORM", "REFERRAL", "OTHER"] as const;

router.post("/", async (req, res) => {
  const { name, email, phone, company, notes, service, budget, timeframe, source, opportunityName, value, tags } = req.body;
  if (!name || typeof name !== "string" || !name.trim()) {
    res.status(400).json({ error: "Name is required" });
    return;
  }
  const finalSource = ALLOWED_SOURCES.includes(source) ? source : "FORM";
  const safeValue = typeof value === "string" || typeof value === "number"
    ? String(value).replace(/[^0-9.]/g, "") || "0"
    : "0";

  try {
    const id = randomUUID();
    await db.insert(leadsTable).values({
      id,
      name:            name.trim(),
      email:           email           || null,
      phone:           phone           || null,
      company:         typeof company === "string" && company.trim() ? company.trim() : null,
      opportunityName: opportunityName || (service ? `${name.trim()} – ${service}` : ""),
      value:           safeValue,
      status:          "OPEN",
      notes:           notes           || "",
      service:         service         || "",
      budget:          budget          || "",
      timeframe:       timeframe       || "",
      tags:            typeof tags === "string" ? tags.slice(0, 200) : "",
      customFields:    "{}",
      source:          finalSource,
      stage:           "NEW",
    });
    res.status(201).json({ ok: true, id });
  } catch (err) {
    req.log.error({ err }, "public lead capture error");
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
