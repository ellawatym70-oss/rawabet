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


export async function loadOverviewCounters() {
  const supabase = await createClient();

  const now = new Date();
  const startOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0)
  ).toISOString();
  const endOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0)
  ).toISOString();

  const [draftCountRes, inReviewCountRes, scheduledTodayRes, publishedCountRes] = await Promise.all([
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
  ]);
  const counters = [
    { label: "مسودات نشطة", value: draftCountRes.count ?? 0 },
    { label: "قيد المراجعة", value: inReviewCountRes.count ?? 0 },
    { label: "مجدولة اليوم", value: scheduledTodayRes.count ?? 0 },
    { label: "منشورة", value: publishedCountRes.count ?? 0 },
  ];

  return { counters };
}

export async function loadOverviewQueues() {
  const supabase = await createClient();
  const [reviewQueueRes, scheduledQueueRes, pitchQueueRes] = await Promise.all([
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
  ]);
  const reviewRows: AttentionArticleRow[] = reviewQueueRes.data ?? [];
  const scheduledRows: AttentionArticleRow[] = scheduledQueueRes.data ?? [];
  const pitchRows: AttentionArticleRow[] = pitchQueueRes.data ?? [];
  return { reviewRows, scheduledRows, pitchRows };
}

export async function loadOverviewActivity(profile: EditorialProfile) {
  const allowActivity = canViewAnalytics(profile);
  if (!allowActivity) return { allowActivity, activityRows: [] as ActivityEntry[] };
  const supabase = await createClient();
  const { data } = await supabase
    .from("activity_log")
    .select("id, action, entity_type, from_status, to_status, created_at")
    .order("created_at", { ascending: false })
    .limit(10);
  return { allowActivity, activityRows: data ?? [] };
}

export async function loadOverview(profile: EditorialProfile) {
  const [counts, queues, activity] = await Promise.all([
    loadOverviewCounters(), loadOverviewQueues(), loadOverviewActivity(profile),
  ]);
  return { canCreate: canCreateArticle(profile), ...counts, ...queues, ...activity };
}
