import { createHmac, timingSafeEqual } from "node:crypto";
import { getServerSupabaseSecretEnv } from "@/lib/env";

function signVisit(actorId: string, expiresAt: string, credentialDigest: string) {
  return createHmac("sha256", getServerSupabaseSecretEnv().secretKey)
    .update(`review-visit:${actorId}:${expiresAt}:${credentialDigest}`).digest("hex");
}

export function createReviewVisit(actorId: string, credentialDigest: string) {
  const expiresAt = String(Date.now() + 15 * 60_000);
  return `${expiresAt}.${signVisit(actorId, expiresAt, credentialDigest)}`;
}

export function isReviewVisitActive(actorId: string, visit: string, credentialDigest: string) {
  const match = /^(\d{13})\.([a-f0-9]{64})$/.exec(visit);
  return !!match && Number(match[1]) > Date.now() &&
    timingSafeEqual(Buffer.from(match[2], "hex"), Buffer.from(signVisit(actorId, match[1], credentialDigest), "hex"));
}
