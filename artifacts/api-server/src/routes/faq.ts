import { Router } from "express";
import { db, faqQuestionsTable } from "@workspace/db";
import { randomUUID } from "crypto";

// Public, unauthenticated endpoint for FAQ question submissions
const router = Router();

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
    const id = randomUUID();
    await db.insert(faqQuestionsTable).values({
      id,
      name: name.trim(),
      email: email.trim(),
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
