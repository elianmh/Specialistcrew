import { Router } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";

const router = Router();

router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email) {
    res.status(400).json({ error: "Email required" });
    return;
  }

  try {
    let user = await db.query.usersTable.findFirst({ where: eq(usersTable.email, email) });

    if (!user) {
      const hash = password ? await bcrypt.hash(password, 10) : null;
      const id = randomUUID();
      const name = email.split("@")[0];
      await db.insert(usersTable).values({ id, email, name, passwordHash: hash, role: "USER" });
      user = await db.query.usersTable.findFirst({ where: eq(usersTable.email, email) });
    }

    if (!user) {
      res.status(500).json({ error: "User creation failed" });
      return;
    }

    // @ts-ignore
    req.session = req.session || {};
    // Use a simple cookie-based session via cookie-parser
    res.cookie("sc_uid", user.id, {
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: "lax",
    });

    res.json({
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
  } catch (err) {
    req.log.error({ err }, "login error");
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/logout", (req, res) => {
  res.clearCookie("sc_uid");
  res.json({ ok: true });
});

export default router;
