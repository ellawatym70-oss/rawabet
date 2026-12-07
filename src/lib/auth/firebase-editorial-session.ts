import { cache } from "react";
import { headers } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { getPublicSupabaseEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database";
import { getFirebaseHostingToken } from "./firebase-accounts";
import { getFirebaseEditorialAccounts, isFirebaseEnrollmentEnabled } from "./firebase-editorial-enrollment";
import { studioTabProofPattern, studioTabSessionHeader } from "./studio-tab-session";

function hashProof(proof: string) {
  return createHash("sha256").update(proof).digest("hex");
}

export async function openEditorialTabSession(profileId: string) {
  const proof = randomBytes(32).toString("base64url");
  const { data, error } = await createAdminClient().rpc("open_firebase_editorial_session", {
    actor_id: profileId, digest: hashProof(proof),
  });
  return !error && data ? proof : null;
}

async function readEditorialTabSession(activity = false) {
  if (!isFirebaseEnrollmentEnabled()) return null;
  const proof = (await headers()).get(studioTabSessionHeader);
  if (!proof || !studioTabProofPattern.test(proof)) return null;
  const digest = hashProof(proof);
  const { data, error } = await createAdminClient().rpc("check_firebase_editorial_session", {
    digest, active_interaction: activity,
  }).abortSignal(AbortSignal.timeout(5000));
  return error || !data ? null : { profileId: data, digest };
}

export async function checkEditorialTabSession(activity = false) {
  return (await readEditorialTabSession(activity))?.profileId ?? null;
}

export async function closeEditorialTabSession() {
  if (!isFirebaseEnrollmentEnabled()) return;
  const proof = (await headers()).get(studioTabSessionHeader);
  if (proof && studioTabProofPattern.test(proof)) {
    await createAdminClient().rpc("close_firebase_editorial_session", { digest: hashProof(proof) });
  }
}

interface BridgeToken { token: string; expires: number }
const bridgeTokens = new Map<string, BridgeToken>();

async function getFirebaseDatabaseToken(profileId: string, sessionDigest: string) {
  const signer = process.env.RAWABET_FIREBASE_SIGNER_EMAIL?.trim();
  const accounts = getFirebaseEditorialAccounts();
  if (!signer || !/^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+\.iam\.gserviceaccount\.com$/.test(signer) || !accounts) {
    throw new Error("Firebase studio connector is not configured");
  }
  const now = Math.floor(Date.now() / 1000);
  const existing = bridgeTokens.get(sessionDigest);
  if (existing && existing.expires > now) return existing.token;
  const audience = "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit";
  const payload = JSON.stringify({
    iss: signer, sub: signer, aud: audience, iat: now, exp: now + 300,
    uid: profileId, claims: { role: "authenticated", rawabet_studio_access: true, rawabet_session: sessionDigest },
  });
  const endpoint = `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(signer)}:signJwt`;
  const result = await fetch(endpoint, {
    method: "POST",
    headers: { Authorization: `Bearer ${await getFirebaseHostingToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ payload }), redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000),
  });
  if (!result.ok) throw new Error("Firebase studio credentials are unavailable");
  const { signedJwt } = await result.json();
  if (typeof signedJwt !== "string") throw new Error("Firebase studio credentials are unavailable");
  const token = await accounts.exchangeCustomToken(signedJwt);
  if (!token) throw new Error("Firebase studio session failed");
  if (bridgeTokens.size >= 32) bridgeTokens.clear();
  bridgeTokens.set(sessionDigest, { token, expires: now + 1200 });
  return token;
}

export const getFirebaseEditorialDbSession = cache(async () => {
  const studio = await readEditorialTabSession();
  if (!studio) return null;
  const { url, publishableKey } = getPublicSupabaseEnv();
  return {
    profileId: studio.profileId,
    client: createClient<Database>(url, publishableKey, { accessToken: () => getFirebaseDatabaseToken(studio.profileId, studio.digest) }),
  };
});
