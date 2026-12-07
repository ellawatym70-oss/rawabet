import type { EditorialProfile } from "@/lib/auth/rbac";
import { allowsLegacyEditorialLogin, isFirebaseEnrollmentEnabled } from "@/lib/auth/firebase-editorial-enrollment";
import { createAdminClient } from "@/lib/supabase/admin";

export async function loadTeamRequests(profile: EditorialProfile) {
  const admin = createAdminClient();
  const args = { admin_id: profile.id };
  const firebaseEnrollment = isFirebaseEnrollmentEnabled();
  const legacyAllowed = allowsLegacyEditorialLogin();
  const [legacy, firebase] = await Promise.all([
    legacyAllowed ? admin.rpc("list_editorial_requests", args) : null,
    firebaseEnrollment ? admin.rpc("list_firebase_memberships", args) : null,
  ]);
  return {
    firebaseEnrollment,
    canLinkFirebaseAdmin: firebaseEnrollment && legacyAllowed,
    unavailable: Boolean(legacy?.error ?? firebase?.error),
    requests: [
      ...(legacy?.data ?? []).map((row) => ({ ...row, provider: undefined })),
      ...(firebase?.data ?? []).map((row) => ({
        profile_id: row.firebase_uid, email: row.email, full_name: row.display_name, provider: "firebase" as const,
      })),
    ],
  };
}
