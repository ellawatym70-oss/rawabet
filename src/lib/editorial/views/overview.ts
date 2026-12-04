import { type AttentionArticleRow } from "@/components/studio/StudioAttentionTable";
import {
  canCreateArticle,
  canViewAnalytics,
} from "@/lib/auth/rbac";
import { createClient } from "@/lib/supabase/server";
import type { EditorialProfile } from "@/lib/auth/rbac";
interface ActivityEntry {
  id: string;
  action: string;
  entity_type: string;
  from_status: string | null;
  to_status: string | null;
  created_at: string;
}


export async function loadOverview(profile: EditorialProfile) {
  const supabase = await createClient();

  const now = new Date();
  const startOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0)
  ).toISOString();
  const endOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0)
  ).toISOString();

  const allowActivity = canViewAnalytics(profile);

  const [
    draftCountRes,
    inReviewCountRes,
    scheduledTodayRes,
    publishedCountRes,
    reviewQueueRes,
    scheduledQueueRes,
    pitchQueueRes,
    activityRes,
  ] = await Promise.all([
    supabase
      .from("articles")
      .select("id", { count: "exact", head: true })
      .eq("status", "draft"),
    supabase
      .from("articles")
      .select("id", { count: "exact", head: true })
      .eq("status", "in_review"),
    supabase
      .from("articles")
      .select("id", { count: "exact", head: true })
      .eq("status", "scheduled")
      .gte("scheduled_at", startOfToday)
      .lt("scheduled_at", endOfToday),
    supabase
      .from("articles")
      .select("id", { count: "exact", head: true })
      .eq("status", "published"),
    supabase
      .from("articles")
      .select("id, title, type, status, updated_at, scheduled_at, is_demo")
      .in("status", ["in_review", "changes_requested"])
      .order("updated_at", { ascending: false })
      .limit(12),
    supabase
      .from("articles")
      .select("id, title, type, status, updated_at, scheduled_at, is_demo")
      .eq("status", "scheduled")
      .order("scheduled_at", { ascending: true })
      .limit(12),
    supabase
      .from("articles")
      .select("id, title, type, status, updated_at, scheduled_at, is_demo")
      .eq("status", "pitch")
      .order("updated_at", { ascending: false })
      .limit(12),
    allowActivity
      ? supabase
          .from("activity_log")
          .select("id, action, entity_type, from_status, to_status, created_at")
          .order("created_at", { ascending: false })
          .limit(10)
      : Promise.resolve({ data: [] as ActivityEntry[], error: null }),
  ]);

  const counters = [
    { label: "مسودات نشطة", value: draftCountRes.count ?? 0 },
    { label: "قيد المراجعة", value: inReviewCountRes.count ?? 0 },
    { label: "مجدولة اليوم", value: scheduledTodayRes.count ?? 0 },
    { label: "منشورة", value: publishedCountRes.count ?? 0 },
  ];

  const reviewRows: AttentionArticleRow[] = reviewQueueRes.data ?? [];
  const scheduledRows: AttentionArticleRow[] = scheduledQueueRes.data ?? [];
  const pitchRows: AttentionArticleRow[] = pitchQueueRes.data ?? [];
  const activityRows: ActivityEntry[] = activityRes.data ?? [];


  return { canCreate: canCreateArticle(profile), allowActivity, counters, reviewRows, scheduledRows, pitchRows, activityRows };
}
