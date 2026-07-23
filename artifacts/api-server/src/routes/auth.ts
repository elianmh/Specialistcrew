import { Router } from "express";
import { db, usersTable, mobileSessionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { randomUUID, randomBytes } from "crypto";

// 30-day expiry for mobile sessions
const MOBILE_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

async function createMobileSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + MOBILE_SESSION_TTL_MS);
  await db.insert(mobileSessionsTable).values({ token, userId, expiresAt });
  return token;
}

const router = Router();

router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required" });
    return;
  }

  try {
    const user = await db.query.usersTable.findFirst({ where: eq(usersTable.email, email) });

    if (!user) {
      res.status(401).json({ error: "No account found with that email. Want to create one?" });
      return;
    }

    if (!user.passwordHash) {
      res.status(401).json({ error: "Invalid password" });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Incorrect password" });
      return;
    }

    res.cookie("sc_uid", user.id, {
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: "lax",
    });

    // Generate a mobile session token for non-browser clients (e.g. Expo)
    const mobileToken = await createMobileSession(user.id);

    res.json({
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      mobileToken,
    });
  } catch (err) {
    req.log.error({ err }, "login error");
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/register", async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    res.status(400).json({ error: "Name, email and password are required" });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: "Password must be at least 6 characters" });
    return;
  }

  try {
    const existing = await db.query.usersTable.findFirst({ where: eq(usersTable.email, email) });
    if (existing) {
      res.status(409).json({ error: "An account already exists with that email" });
      return;
    }

    const hash = await bcrypt.hash(password, 10);
    const id = randomUUID();
    await db.insert(usersTable).values({ id, email, name, passwordHash: hash, role: "USER" });

    res.cookie("sc_uid", id, {
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: "lax",
    });

    // Generate a mobile session token for non-browser clients (e.g. Expo)
    const mobileToken = await createMobileSession(id);

    res.status(201).json({
      user: { id, email, name, role: "USER" },
      mobileToken,
    });
  } catch (err) {
    req.log.error({ err }, "register error");
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/me", async (req, res) => {
  const userId = req.cookies?.sc_uid;
  if (!userId) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  try {
    const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, userId) });
    if (!user) {
      res.status(401).json({ error: "User not found" });
      return;
    }
    res.json({ user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  } catch (err) {
    req.log.error({ err }, "me error");
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/logout", async (req, res) => {
  res.clearCookie("sc_uid");
  // Clean up mobile session token if present
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : undefined;
  if (bearerToken) {
    try {
      await db.delete(mobileSessionsTable).where(eq(mobileSessionsTable.token, bearerToken));
    } catch {}
  }
  res.json({ ok: true });
});

export default router;
