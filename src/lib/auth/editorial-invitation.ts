import { createHash, randomBytes } from "node:crypto";

export function digestInvitation(token: string): string | null {
  return /^[A-Za-z0-9_-]{43}$/.test(token)
    ? createHash("sha256").update(token).digest("hex")
    : null;
}

export function createInvitationToken(): string {
  return randomBytes(32).toString("base64url");
}
