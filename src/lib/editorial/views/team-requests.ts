import type { EditorialProfile } from "@/lib/auth/rbac";
import { isFirebaseEnrollmentEnabled } from "@/lib/auth/firebase-editorial-enrollment";
import { createAdminClient } from "@/lib/supabase/admin";

export async function loadTeamRequests(profile: EditorialProfile) {
  const admin = createAdminClient();
  const args = { admin_id: profile.id };
  const [legacy, firebase] = await Promise.all([
    admin.rpc("list_editorial_requests", args),
    isFirebaseEnrollmentEnabled() ? admin.rpc("list_firebase_memberships", args) : null,
  ]);
  return {
    firebaseEnrollment: isFirebaseEnrollmentEnabled(),
    unavailable: Boolean(legacy.error ?? firebase?.error),
    requests: [
      ...(legacy.data ?? []).map((row) => ({ ...row, provider: undefined })),
      ...(firebase?.data ?? []).map((row) => ({
        profile_id: row.firebase_uid, email: row.email, full_name: row.display_name, provider: "firebase" as const,
      })),
    ],
  };
}
