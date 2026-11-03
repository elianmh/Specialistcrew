import type { NextFunction, Request, Response } from "express";
import { db, adminAuditLogsTable } from "@workspace/db";
import { randomUUID } from "crypto";

const ACTION_LABELS: Record<string, string> = {
  POST: "created",
  PUT: "updated",
  PATCH: "updated",
  DELETE: "deleted",
};

function safeDetails(body: unknown): string {
  if (!body || typeof body !== "object") return "{}";
  const redact = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(redact);
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, nested]) => [
        key,
        /(password|pass|secret|token|api.?key|credential)/i.test(key) ? "[redacted]" : redact(nested),
      ]),
    );
  };
  const json = JSON.stringify(redact(body));
  return json.length > 3000 ? `${json.slice(0, 3000)}…` : json;
}

export function auditAdminAction(req: Request, res: Response, next: NextFunction) {
  if (!ACTION_LABELS[req.method]) {
    next();
    return;
  }

  res.on("finish", () => {
    if (res.statusCode >= 400 || !req.authedUser) return;
    const originalPath = req.originalUrl.split("?")[0] || req.path;
    const path = originalPath.replace(/^\/api\/agent\/control(?=\/)/, "/api");
    const segments = path.split("/").filter(Boolean);
    const section = segments[1] === "admin" ? (segments[2] || "admin") : (segments[1] || "admin");
    void db.insert(adminAuditLogsTable).values({
      id: randomUUID(),
      actorId: req.authedUser.id,
      actorName: req.authedUser.name,
      actorEmail: req.authedUser.email,
      action: `${ACTION_LABELS[req.method]} ${section}`,
      method: req.method,
      path,
      details: JSON.stringify({
        ...(path.startsWith("/api/admin/assistant")
          ? { assistant: true, privateConversationBodyOmitted: true }
          : JSON.parse(safeDetails(req.body))),
        ...(req.supremeAgent ? { agentCredentialId: req.supremeAgent.credentialId, agentMode: "supreme_admin" } : {}),
      }),
    }).catch((err) => req.log.error({ err }, "admin audit log error"));
  });

  next();
}