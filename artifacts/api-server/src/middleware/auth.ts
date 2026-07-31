import { Request, Response, NextFunction } from "express";
import { getAuth, clerkClient } from "@clerk/express";
import { db, usersTable, mobileSessionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";

declare global {
  namespace Express {
    interface Request {
      authedUser?: {
        id: string;
        email: string;
        name: string | null;
        role: string;
      };
    }
  }
}

/** JIT-provision or link a Clerk user to our DB users table. */
async function resolveClerkUser(clerkUserId: string) {
  // 1. Already linked by clerkId?
  let user = await db.query.usersTable.findFirst({
    where: eq(usersTable.clerkId, clerkUserId),
  });
  if (user) return user;

  // 2. Fetch profile from Clerk to get email
  const clerkUser = await (await clerkClient()).users.getUser(clerkUserId);
  const email = clerkUser.emailAddresses[0]?.emailAddress ?? "";
  const name =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") ||
    clerkUser.username ||
    email;

  // 3. Existing user with same email? Link them (preserves ADMIN role, etc.)
  if (email) {
    const existing = await db.query.usersTable.findFirst({
      where: eq(usersTable.email, email),
    });
    if (existing) {
      await db.update(usersTable).set({ clerkId: clerkUserId }).where(eq(usersTable.id, existing.id));
      return { ...existing, clerkId: clerkUserId };
    }
  }

  // 4. Brand-new user — provision record
  const id = randomUUID();
  await db.insert(usersTable).values({
    id,
    clerkId: clerkUserId,
    email,
    name: name || null,
    role: "USER",
  });
  return db.query.usersTable.findFirst({ where: eq(usersTable.id, id) });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    // ── Web / Clerk mobile path ──────────────────────────────────────────
    const auth = getAuth(req);
    if (auth?.userId) {
      const user = await resolveClerkUser(auth.userId);
      if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }
      req.authedUser = { id: user.id, email: user.email, name: user.name, role: user.role };
      next();
      return;
    }

    // ── Legacy mobile bearer-token path (until mobile migrates to Clerk) ─
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : undefined;

    if (bearerToken) {
      const session = await db.query.mobileSessionsTable.findFirst({
        where: eq(mobileSessionsTable.token, bearerToken),
        with: { user: true },
      });
      if (!session || session.expiresAt < new Date()) {
        res.status(401).json({ error: "Session invalid or expired" });
        return;
      }
      req.authedUser = {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        role: session.user.role,
      };
      next();
      return;
    }

    res.status(401).json({ error: "Unauthorized" });
  } catch (err) {
    console.error("[requireAuth] Unhandled error:", err);
    res.status(500).json({ error: "Server error" });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.authedUser?.role !== "ADMIN") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  next();
}
