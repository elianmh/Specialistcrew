import { Request, Response, NextFunction } from "express";
import { db, usersTable } from "@workspace/db";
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
  // Support both cookie (web) and Authorization Bearer header (mobile)
  const cookieUserId = req.cookies?.sc_uid;
  const authHeader = req.headers.authorization;
  const bearerUserId =
    authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : undefined;

  const userId = cookieUserId || bearerUserId;

  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    });

    if (!user) {
      if (cookieUserId) res.clearCookie("sc_uid");
      res.status(401).json({ error: "Session invalid" });
      return;
    }

    req.authedUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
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
