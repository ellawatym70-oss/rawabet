import type { EditorialArticleStatus, EditorialArticleType } from "@/components/ui/Badge";
import { createClient } from "@/lib/supabase/server";

export async function loadAnalytics() {
  const supabase = await createClient();

  const [articlesRes, anglesRes, articleAnglesRes, sourcesRes, collectionsRes, mediaCountRes] =
    await Promise.all([
      supabase
        .from("articles")
        .select("id, status, type, reading_time_min, facts_reviewed"),
      supabase
        .from("angles")
        .select("id, name, sort_order")
        .order("sort_order", { ascending: true }),
      supabase.from("article_angles").select("article_id, angle_id"),
      supabase.from("sources").select("article_id"),
      supabase.from("collections").select("id, status"),
      supabase.from("media").select("id", { count: "exact", head: true }),
    ]);

  const articles = articlesRes.data ?? [];
  const totalArticles = articles.length;
  const publishedCount = articles.filter((a) => a.status === "published").length;
  const inReviewCount = articles.filter((a) => a.status === "in_review").length;
  const factsReviewedCount = articles.filter((a) => a.facts_reviewed).length;

  const avgReadingTime =
    totalArticles > 0
      ? Math.round(
          articles.reduce((sum, a) => sum + (a.reading_time_min || 1), 0) /
            totalArticles
        )
      : 0;

  const articlesWithSources = new Set(
    (sourcesRes.data ?? []).map((s) => s.article_id)
  );
  const sourceCoveragePct =
    totalArticles > 0
      ? Math.round((articlesWithSources.size / totalArticles) * 100)
      : 0;

  const byStatus = new Map<EditorialArticleStatus, number>();
  const byType = new Map<EditorialArticleType, number>();
  for (const a of articles) {
    const s = a.status as EditorialArticleStatus;
    const t = a.type as EditorialArticleType;
    byStatus.set(s, (byStatus.get(s) ?? 0) + 1);
    byType.set(t, (byType.get(t) ?? 0) + 1);
  }

  const angleCountMap = new Map<string, number>();
  for (const link of articleAnglesRes.data ?? []) {
    angleCountMap.set(link.angle_id, (angleCountMap.get(link.angle_id) ?? 0) + 1);
  }

  const collectionsTotal = (collectionsRes.data ?? []).length;
  const collectionsPublished = (collectionsRes.data ?? []).filter(
    (c) => c.status === "published"
  ).length;
  const mediaCount = mediaCountRes.count ?? 0;


  return {
    totalArticles, publishedCount, inReviewCount, sourceCoveragePct, avgReadingTime,
    angles: anglesRes.data ?? [], angleCountMap: Object.fromEntries(angleCountMap),
    byType: Object.fromEntries(byType), byStatus: Object.fromEntries(byStatus),
    factsReviewedCount, collectionsPublished, collectionsTotal, mediaCount,
  };
}
