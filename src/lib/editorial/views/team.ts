import type {
  TeamManagerClient,
  TeamMemberRow,
} from "@/components/studio/team/TeamManagerClient";
import { canManageUsers, type UserRole } from "@/lib/auth/rbac";
import { createClient } from "@/lib/supabase/server";
import type { EditorialProfile } from "@/lib/auth/rbac";
import type { ComponentProps } from "react";

export async function loadTeam(profile: EditorialProfile) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select(
      "id, full_name, slug, email, role, can_review_facts, bio, is_active, created_at"
    )
    .is("member_removed_at", null)
    .order("created_at", { ascending: true });

  const members: TeamMemberRow[] = (data ?? []).map((p) => ({
    id: p.id,
    full_name: p.full_name,
    slug: p.slug,
    email: p.email,
    role: p.role as UserRole,
    can_review_facts: p.can_review_facts,
    bio: p.bio,
    is_active: p.is_active,
    created_at: p.created_at,
  }));


  return {
    currentUserId: profile.id, canManage: canManageUsers(profile), members,
    firebaseEnrollment: process.env.RAWABET_FIREBASE_ENROLLMENT === "1",
  } satisfies ComponentProps<typeof TeamManagerClient>;
}
