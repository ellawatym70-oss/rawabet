import type { SettingsClient } from "@/components/studio/settings/SettingsClient";
import { canManageUsers } from "@/lib/auth/rbac";
import { createClient } from "@/lib/supabase/server";
import type { EditorialProfile } from "@/lib/auth/rbac";
import type { ComponentProps } from "react";

export async function loadSettings(profile: EditorialProfile) {
  const canEditSiteSettings = canManageUsers(profile);
  const supabase = await createClient();

  const [settingsRes, demoArticlesRes, demoCollectionsRes, demoMediaRes] =
    await Promise.all([
      supabase
        .from("site_settings")
        .select("key, value")
        .in("key", ["site_name", "tagline", "numeral_style"]),
      supabase
        .from("articles")
        .select("id", { count: "exact", head: true })
        .eq("is_demo", true),
      supabase
        .from("collections")
        .select("id", { count: "exact", head: true })
        .eq("is_demo", true),
      supabase
        .from("media")
        .select("id", { count: "exact", head: true })
        .eq("is_demo", true),
    ]);

  const settingsMap = new Map<string, Record<string, unknown>>();
  for (const row of settingsRes.data ?? []) {
    if (row.value && typeof row.value === "object" && !Array.isArray(row.value)) {
      settingsMap.set(row.key, row.value as Record<string, unknown>);
    }
  }

  const siteNameObj = settingsMap.get("site_name") ?? {};
  const taglineObj = settingsMap.get("tagline") ?? {};
  const numeralsObj = settingsMap.get("numeral_style") ?? {};


  return {
    canEditSiteSettings,
    initialSiteNameAr: typeof siteNameObj.ar === "string" ? siteNameObj.ar : "روابط",
    initialSiteNameEn: typeof siteNameObj.en === "string" ? siteNameObj.en : "Rawabet",
    initialTaglineAr: typeof taglineObj.ar === "string" ? taglineObj.ar : "ما الذي انقطع؟",
    initialArticleNumerals: numeralsObj.article === "western" ? "western" : "arabic_indic",
    initialStudioNumerals: numeralsObj.studio === "arabic_indic" ? "arabic_indic" : "western",
    demoArticlesCount: demoArticlesRes.count ?? 0,
    demoCollectionsCount: demoCollectionsRes.count ?? 0,
    demoMediaCount: demoMediaRes.count ?? 0,
  } satisfies ComponentProps<typeof SettingsClient>;
}
