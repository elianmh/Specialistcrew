import { Router } from "express";
import { db, faqQuestionsTable, faqItemsTable, usersTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { randomUUID } from "crypto";

// Public, unauthenticated endpoints for FAQ
const router = Router();

// GET /api/faq/items — returns active FAQ items ordered by sortOrder
router.get("/items", async (req, res) => {
  try {
    const items = await db.query.faqItemsTable.findMany({
      where: eq(faqItemsTable.active, true),
      orderBy: [asc(faqItemsTable.sortOrder), asc(faqItemsTable.createdAt)],
    });
    res.json({ items });
  } catch (err) {
    req.log.error({ err }, "faq items fetch error");
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/questions", async (req, res) => {
  const { name, email, phone, question } = req.body;
  if (!name || typeof name !== "string" || !name.trim()) {
    res.status(400).json({ error: "Name is required" });
    return;
  }
  if (!email || typeof email !== "string" || !email.trim()) {
    res.status(400).json({ error: "Email is required" });
    return;
  }
  if (!question || typeof question !== "string" || !question.trim()) {
    res.status(400).json({ error: "Question is required" });
    return;
  }

  try {
    // Auto-create a user account if one doesn't exist yet for this email.
    // No password hash — admin must set one before they can log in.
    const cleanEmail = email.trim().toLowerCase();
    const existing = await db.query.usersTable.findFirst({
      where: eq(usersTable.email, cleanEmail),
    });
    if (!existing) {
      await db.insert(usersTable).values({
        id: randomUUID(),
        email: cleanEmail,
        name: name.trim(),
        passwordHash: null,
        role: "USER",
      });
    }

    const id = randomUUID();
    await db.insert(faqQuestionsTable).values({
      id,
      name: name.trim(),
      email: cleanEmail,
      phone: phone || "",
      question: question.trim(),
      status: "PENDING",
    });
    res.status(201).json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "faq question submit error");
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
