import { Request, Response, NextFunction } from "express";
import { getAuth, clerkClient } from "@clerk/express";
import { db, usersTable, mobileSessionsTable, appSettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import { sendSignupNotification, sendSigninNotification } from "../lib/email";

const SIX_HOURS = 6 * 60 * 60 * 1000;

async function maybeNotify(event: "signup" | "signin", user: { name: string | null; email: string; id: string; lastSigninNotifiedAt: Date | null }) {
  try {
    const settings = await db.query.appSettingsTable.findFirst({ where: eq(appSettingsTable.id, "default") });
    if (!settings) return;
    const adminEmail = settings.adminEmail || "elianmh21@gmail.com";
    const displayName = user.name || user.email;

    if (event === "signup" && settings.notifySignup) {
      sendSignupNotification({ name: displayName, email: user.email }, adminEmail).catch(() => {});
      return;
    }
    if (event === "signin" && settings.notifySignin) {
      const now = Date.now();
      const last = user.lastSigninNotifiedAt ? user.lastSigninNotifiedAt.getTime() : 0;
      if (now - last > SIX_HOURS) {
        await db.update(usersTable).set({ lastSigninNotifiedAt: new Date() }).where(eq(usersTable.id, user.id));
        sendSigninNotification({ name: displayName, email: user.email }, adminEmail).catch(() => {});
      }
    }
  } catch {
    // notifications are best-effort — never block the request
  }
}

declare global {
  namespace Express {
    interface Request {
      supremeAgent?: { credentialId: string; ownerId: string };
      authedUser?: {
        id: string;
        email: string;
        name: string | null;
        role: string;
        permissions: string[];
        active: boolean;
      };
    }
  }
}

function parsePermissions(value: string | null | undefined): string[] {
  try {
    const parsed = JSON.parse(value || "[]");
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function toAuthedUser(user: typeof usersTable.$inferSelect) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    permissions: parsePermissions(user.permissions),
    active: user.active,
  };
}

/** JIT-provision or link a Clerk user to our DB users table. */
async function resolveClerkUser(clerkUserId: string) {
  // 1. Already linked by clerkId?
  let user = await db.query.usersTable.findFirst({
    where: eq(usersTable.clerkId, clerkUserId),
  });
  if (user) {
    // Existing user — trigger sign-in notification (rate-limited to once per 6h)
    maybeNotify("signin", user).catch(() => {});
    return user;
  }

  // 2. Fetch profile from Clerk to get email
  const clerkUser = await clerkClient.users.getUser(clerkUserId);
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
      const linked = { ...existing, clerkId: clerkUserId };
      maybeNotify("signin", linked).catch(() => {});
      return linked;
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
  const newUser = await db.query.usersTable.findFirst({ where: eq(usersTable.id, id) });
  if (newUser) maybeNotify("signup", newUser).catch(() => {});
  return newUser;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    if (req.supremeAgent && req.authedUser?.id === req.supremeAgent.ownerId) {
      next(); return;
    }
    // ── Web / Clerk mobile path ──────────────────────────────────────────
    const auth = getAuth(req);
    if (auth?.userId) {
      const user = await resolveClerkUser(auth.userId);
      if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }
      req.authedUser = toAuthedUser(user);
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
        permissions: parsePermissions(session.user.permissions),
        active: session.user.active,
      };
      next();
      return;
    }

    res.status(401).json({ error: "Unauthorized" });
  } catch (err) {
    req.log.error({ err }, "requireAuth unhandled error");
    res.status(500).json({ error: "Server error" });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.authedUser?.role !== "ADMIN" || !req.authedUser.active) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  next();
}

export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.authedUser;
    if (!user || user.role !== "ADMIN" || !user.active) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    // Existing administrators with no explicit permissions are full-access owners.
    if (user.permissions.length === 0 || user.permissions.includes(permission)) {
      next();
      return;
    }
    res.status(403).json({ error: "You do not have permission to access this section" });
  };
}
