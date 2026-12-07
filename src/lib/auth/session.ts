import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import {
  safeRedirectPath,
  type EditorialProfile,
  type UserRole,
} from "./rbac";

export type EditorialAuthResult =
  | { status: "active"; profile: EditorialProfile }
  | { status: "inactive"; profile: EditorialProfile };

export type RoleAuthResult =
  | { status: "active"; profile: EditorialProfile }
  | { status: "inactive"; profile: EditorialProfile }
  | { status: "forbidden"; profile: EditorialProfile };

/**
 * Server-only helper that always authenticates via supabase.auth.getUser()
 * (never trusts getSession() on the server) and loads the caller's profile.
 */
export const getCurrentEditorialUser = cache(
  async (): Promise<EditorialProfile | null> => {
    if (typeof window !== "undefined") {
      throw new Error(
        "Security violation: getCurrentEditorialUser() is strictly server-only."
      );
    }

    if (!isSupabaseConfigured()) {
      return null;
    }

    if (process.env.RAWABET_FIREBASE_ENROLLMENT === "1") {
      const { getFirebaseEditorialDbSession } = await import("./firebase-editorial-session");
      const firebase = await getFirebaseEditorialDbSession();
      if (firebase) {
        const { data, error } = await firebase.client.from("profiles")
          .select("id, full_name, slug, email, role, can_review_facts, bio, avatar_media_id, is_active")
          .eq("id", firebase.profileId).maybeSingle();
        return error || !data?.is_active ? null : data;
      }
      if (process.env.RAWABET_ALLOW_LEGACY_STUDIO_LOGIN !== "1") return null;
    }
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return null;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select(
        "id, full_name, slug, email, role, can_review_facts, bio, avatar_media_id, is_active"
      )
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return null;
    }

    if (process.env.RAWABET_FIREBASE_ENROLLMENT === "1" && profile.role !== "admin") return null;
    return profile;
  }
);

/**
 * Ensures an authenticated user exists (redirecting to /login?next=... otherwise)
 * and surfaces an explicit "inactive" state when is_active === false.
 */
export async function requireEditorialUser(
  nextPath = "/studio"
): Promise<EditorialAuthResult> {
  await connection();
  const profile = await getCurrentEditorialUser();

  if (!profile) {
    const safeNext = safeRedirectPath(nextPath, "/studio");
    redirect(`/login?next=${encodeURIComponent(safeNext)}`);
  }

  if (!profile.is_active) {
    return { status: "inactive", profile };
  }

  return { status: "active", profile };
}

/**
 * Server-side role gate for privileged Studio routes and actions.
 */
export async function requireRole(
  allowedRoles: readonly UserRole[],
  nextPath = "/studio"
): Promise<RoleAuthResult> {
  const result = await requireEditorialUser(nextPath);

  if (result.status === "inactive") {
    return result;
  }

  if (!allowedRoles.includes(result.profile.role)) {
    return { status: "forbidden", profile: result.profile };
  }

  return { status: "active", profile: result.profile };
}
