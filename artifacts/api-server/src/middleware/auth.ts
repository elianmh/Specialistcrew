import { Request, Response, NextFunction } from "express";
import { db, usersTable, mobileSessionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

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

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  // Web: sc_uid cookie — Mobile: Authorization: Bearer <session_token>
  const cookieUserId = req.cookies?.sc_uid;
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : undefined;

  if (!cookieUserId && !bearerToken) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    if (cookieUserId) {
      // Web cookie path: look up user by id stored in cookie
      const user = await db.query.usersTable.findFirst({
        where: eq(usersTable.id, cookieUserId),
      });
      if (!user) {
        res.clearCookie("sc_uid");
        res.status(401).json({ error: "Session invalid" });
        return;
      }
      req.authedUser = { id: user.id, email: user.email, name: user.name, role: user.role };
      next();
      return;
    }

    // Mobile bearer token path: look up session in mobile_sessions table
    const session = await db.query.mobileSessionsTable.findFirst({
      where: eq(mobileSessionsTable.token, bearerToken!),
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
  } catch (err) {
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
