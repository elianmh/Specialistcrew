import { Router } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.post("/make-admin", async (req, res) => {
  const adminPassword = process.env["ADMIN_PASSWORD"];
  if (!adminPassword) {
    res.status(500).json({ error: "ADMIN_PASSWORD not configured" });
    return;
  }

  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: "email and password required" });
    return;
  }

  if (password !== adminPassword) {
    res.status(403).json({ error: "Invalid admin password" });
    return;
  }

  try {
    const result = await db
      .update(usersTable)
      .set({ role: "ADMIN" })
      .where(eq(usersTable.email, email))
      .returning({ id: usersTable.id, email: usersTable.email, role: usersTable.role });

    if (result.length === 0) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.json({ ok: true, user: result[0] });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
