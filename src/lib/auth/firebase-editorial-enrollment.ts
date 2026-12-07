import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPublicSiteUrl } from "@/lib/env";
import { digestInvitation } from "./editorial-invitation";
import { createFirebaseAccounts } from "./firebase-accounts";
import { registerInvitedFirebaseAccount, type FirebaseRegistrationResult } from "./firebase-invitation-registration";

const configSchema = z.object({
  FIREBASE_AUTH_PROJECT_ID: z.string().regex(/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/),
  FIREBASE_AUTH_WEB_API_KEY: z.string().trim().min(1),
});

export function isFirebaseEnrollmentEnabled() {
  return process.env.RAWABET_FIREBASE_ENROLLMENT === "1";
}

export function allowsLegacyEditorialLogin() {
  return !isFirebaseEnrollmentEnabled() || process.env.RAWABET_ALLOW_LEGACY_STUDIO_LOGIN === "1";
}

export function getFirebaseEditorialIssuer() {
  const config = configSchema.safeParse(process.env);
  return config.success ? `https://securetoken.google.com/${config.data.FIREBASE_AUTH_PROJECT_ID}` : null;
}

export function getFirebaseEditorialAccounts() {
  const config = configSchema.safeParse(process.env);
  const site = getPublicSiteUrl();
  if (!config.success || !site || site.protocol !== "https:") return null;
  return createFirebaseAccounts({
    projectId: config.data.FIREBASE_AUTH_PROJECT_ID,
    apiKey: config.data.FIREBASE_AUTH_WEB_API_KEY,
    signInUrl: new URL("/login", site).toString(),
  });
}

export async function redeemFirebaseEditorialInvite(
  invite: string, name: string, password: string,
): Promise<FirebaseRegistrationResult> {
  const digest = digestInvitation(invite);
  if (!digest) return "invalid_invitation";
  const accounts = getFirebaseEditorialAccounts();
  if (!accounts) return "unavailable";
  const admin = createAdminClient();

  return registerInvitedFirebaseAccount({ invite, name, password }, {
    create: accounts.create,
    signIn: accounts.signIn,
    sendVerification: accounts.sendVerification,
    async reserve() {
      const { data, error } = await admin.rpc("reserve_firebase_invitation", {
        invitation_digest: digest,
      }).abortSignal(AbortSignal.timeout(5000)).maybeSingle();
      if (error) throw new Error("Firebase invitation reservation failed");
      return data ? { uid: data.firebase_uid, email: data.email, lease: data.lease, suggestedName: data.suggested_name ?? undefined } : null;
    },
    async finalize(_invite, lease, displayName) {
      const { data, error } = await admin.rpc("complete_firebase_invitation_registration", {
        invitation_digest: digest, registration_lease: lease, member_name: displayName,
      }).abortSignal(AbortSignal.timeout(5000));
      if (error) throw new Error("Firebase invitation completion failed");
      return data === true;
    },
    async release(_invite, lease) {
      await admin.rpc("release_firebase_invitation", {
        invitation_digest: digest, registration_lease: lease,
      }).abortSignal(AbortSignal.timeout(5000));
    },
  });
}

export async function verifyFirebaseMembership(email: string, password: string, resend: boolean) {
  const accounts = getFirebaseEditorialAccounts();
  if (!accounts) return "unavailable";
  try {
    const identity = await accounts.signIn(email.trim().toLowerCase(), password);
    if (!identity || !z.uuid().safeParse(identity.uid).success) return "invalid_credentials";
    if (!identity.emailVerified) {
      if (!resend) return "verification_required";
      return await accounts.sendVerification(identity.idToken) ? "verification_sent" : "unavailable";
    }
    const status = await recordVerifiedFirebaseMembership(identity);
    return status === "approved" ? { profileId: identity.uid } : status;
  } catch {
    return "unavailable";
  }
}

export async function recordVerifiedFirebaseMembership(identity: { uid: string; email: string }) {
  if (!z.uuid().safeParse(identity.uid).success) return "invalid_credentials";
  const { data, error } = await createAdminClient().rpc("record_firebase_membership", {
    firebase_id: identity.uid, confirmed_email: identity.email.toLowerCase(),
  });
  if (error) return "unavailable";
  return data === "pending" || data === "rejected" || data === "approved" ? data : "invalid_credentials";
}
