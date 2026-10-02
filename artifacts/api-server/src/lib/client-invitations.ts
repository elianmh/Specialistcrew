import { createHash, randomBytes } from "node:crypto";

export function hashInvitationToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function createInvitationToken() {
  const token = randomBytes(32).toString("hex");
  return { token, tokenHash: hashInvitationToken(token) };
}

export function invitationStatus(invitation: {
  revokedAt: Date | null; acceptedAt: Date | null; expiresAt: Date;
}, now = new Date()): "revoked" | "accepted" | "expired" | "pending" {
  if (invitation.acceptedAt) return "accepted";
  if (invitation.revokedAt) return "revoked";
  if (invitation.expiresAt <= now) return "expired";
  return "pending";
}

export class OnboardingError extends Error {
  constructor(public status: number, message: string) { super(message); }
}