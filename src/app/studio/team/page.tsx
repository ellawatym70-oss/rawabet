import { Suspense } from "react";
import {
  TeamManagerClient,
  type TeamMemberRow,
} from "@/components/studio/team/TeamManagerClient";
import { StateNotice } from "@/components/ui/StateNotice";
import { canManageUsers, type UserRole } from "@/lib/auth/rbac";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

async function StudioTeamLoader() {
  const auth = await requireRole(["admin", "editor_in_chief"], "/studio/team");

  if (auth.status === "inactive") {
    return null;
  }

  if (auth.status === "forbidden") {
    return (
      <StateNotice
        variant="error"
        title="ليست لديك صلاحية الاطلاع على الفريق"
        description="إدارة حسابات غرفة التحرير متاحة لمدير النظام ورئيس التحرير."
        actionLabel="العودة إلى اليوم"
        actionHref="/studio"
      />
    );
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select(
      "id, full_name, slug, email, role, can_review_facts, bio, is_active, created_at"
    )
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

  return (
    <TeamManagerClient
      currentUserId={auth.profile.id}
      canManage={canManageUsers(auth.profile)}
      members={members}
    />
  );
}

export default function StudioTeamPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
          جاري تحميل بيانات الفريق…
        </div>
      }
    >
      <StudioTeamLoader />
    </Suspense>
  );
}
