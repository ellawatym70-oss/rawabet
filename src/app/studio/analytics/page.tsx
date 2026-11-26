import { Suspense } from "react";
import {
  ARTICLE_STATUS_META,
  ARTICLE_TYPE_META,
  type EditorialArticleStatus,
  type EditorialArticleType,
} from "@/components/ui/Badge";
import { StateNotice } from "@/components/ui/StateNotice";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

async function StudioAnalyticsLoader() {
  const auth = await requireRole(
    ["admin", "editor_in_chief", "editor"],
    "/studio/analytics"
  );

  if (auth.status === "inactive") {
    return null;
  }

  if (auth.status === "forbidden") {
    return (
      <StateNotice
        variant="error"
        title="ليست لديك صلاحية عرض الإحصاءات التحريرية"
        description="متابعة مؤشرات الإنتاج والالتزام المصدري متاحة للمحررين ورئيس التحرير ومدير النظام."
        actionLabel="العودة إلى اليوم"
        actionHref="/studio"
      />
    );
  }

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

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary">
          التحليلات والإنتاج التحريري
        </h1>
        <p className="text-[length:var(--text-meta)] text-ink-secondary">
          رصد فعلي للمحتوى الموثّق في قاعدة البيانات، مع التزام كامل بعدم تتبع القارئ فردياً.
        </p>
      </div>

      {/* KPI Strip from Live Database */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-4">
          <p className="text-[length:var(--text-caption)] text-ink-secondary">
            إجمالي المواد في غرفة التحرير
          </p>
          <p className="mt-1 text-[length:var(--text-h2)] font-semibold text-ink-primary [font-variant-numeric:tabular-nums]">
            {totalArticles}
          </p>
        </div>

        <div className="rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-4">
          <p className="text-[length:var(--text-caption)] text-ink-secondary">
            المواد المنشورة / قيد المراجعة
          </p>
          <p className="mt-1 text-[length:var(--text-h2)] font-semibold text-ink-primary [font-variant-numeric:tabular-nums]">
            {publishedCount} / {inReviewCount}
          </p>
        </div>

        <div className="rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-4">
          <p className="text-[length:var(--text-caption)] text-ink-secondary">
            نسبة التوثيق بالمصادر
          </p>
          <p className="mt-1 text-[length:var(--text-h2)] font-semibold text-ink-primary [font-variant-numeric:tabular-nums]">
            {sourceCoveragePct}%
          </p>
        </div>

        <div className="rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-4">
          <p className="text-[length:var(--text-caption)] text-ink-secondary">
            متوسط زمن القراءة المتوقّع
          </p>
          <p className="mt-1 text-[length:var(--text-h2)] font-semibold text-ink-primary [font-variant-numeric:tabular-nums]">
            {avgReadingTime} د
          </p>
        </div>
      </div>

      {/* Breakdowns */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* By Angle (Optional Topic Tags) */}
        <section className="space-y-3 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-5">
          <h2 className="text-[length:var(--text-h3)] font-semibold text-ink-primary">
            التوزيع عبر الموضوعات
          </h2>
          <ul className="space-y-2 text-[length:var(--text-meta)]">
            {(anglesRes.data ?? []).map((angle) => (
              <li
                key={angle.id}
                className="flex items-center justify-between gap-2 border-b border-border-hairline pb-2 last:border-0 last:pb-0"
              >
                <span className="text-ink-primary">{angle.name}</span>
                <span className="font-semibold text-ink-secondary [font-variant-numeric:tabular-nums]">
                  {angleCountMap.get(angle.id) ?? 0}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* By Type */}
        <section className="space-y-3 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-5">
          <h2 className="text-[length:var(--text-h3)] font-semibold text-ink-primary">
            التوزيع حسب القالب الصحفي
          </h2>
          <ul className="space-y-2 text-[length:var(--text-meta)]">
            {(Object.keys(ARTICLE_TYPE_META) as EditorialArticleType[]).map(
              (typeKey) => (
                <li
                  key={typeKey}
                  className="flex items-center justify-between gap-2 border-b border-border-hairline pb-2 last:border-0 last:pb-0"
                >
                  <span className="text-ink-primary">
                    {ARTICLE_TYPE_META[typeKey].label}
                  </span>
                  <span className="font-semibold text-ink-secondary [font-variant-numeric:tabular-nums]">
                    {byType.get(typeKey) ?? 0}
                  </span>
                </li>
              )
            )}
          </ul>
        </section>

        {/* Workflow & Assets Summary */}
        <section className="space-y-3 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-5">
          <h2 className="text-[length:var(--text-h3)] font-semibold text-ink-primary">
            جاهزية سير العمل والأصول
          </h2>
          <ul className="space-y-2 text-[length:var(--text-meta)]">
            {(
              [
                "draft",
                "in_review",
                "changes_requested",
                "ready",
                "scheduled",
                "published",
              ] as EditorialArticleStatus[]
            ).map((statusKey) => (
              <li
                key={statusKey}
                className="flex items-center justify-between gap-2 border-b border-border-hairline pb-2"
              >
                <span className="text-ink-primary">
                  {ARTICLE_STATUS_META[statusKey].label}
                </span>
                <span className="font-semibold text-ink-secondary [font-variant-numeric:tabular-nums]">
                  {byStatus.get(statusKey) ?? 0}
                </span>
              </li>
            ))}
            <li className="flex items-center justify-between gap-2 pt-1">
              <span className="text-ink-secondary">المواد المدقّقة علمياً</span>
              <span className="font-semibold text-accent-calm [font-variant-numeric:tabular-nums]">
                {factsReviewedCount}
              </span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="text-ink-secondary">الملفات (المنشورة / الكل)</span>
              <span className="font-semibold text-ink-primary [font-variant-numeric:tabular-nums]">
                {collectionsPublished} / {collectionsTotal}
              </span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="text-ink-secondary">الصور في المكتبة</span>
              <span className="font-semibold text-ink-primary [font-variant-numeric:tabular-nums]">
                {mediaCount}
              </span>
            </li>
          </ul>
        </section>
      </div>

      {/* Calm Privacy Telemetry Commitment */}
      <StateNotice
        variant="empty"
        title="سياسة التحليلات الأخلاقية بلا تتبع"
        description="لا تستخدم روابط ملفات ارتباط تتبعية أو بصمات رقمية للزوار. إحصاءات القراءة النشطة ومعدلات الإتمام المجمّعة تُربط فقط بعد إطلاق الواجهة العامة في المرحلة الثالثة دون تخزين أي بيانات شخصية."
      />
    </div>
  );
}

export default function StudioAnalyticsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
          جاري احتساب المؤشرات التحريرية…
        </div>
      }
    >
      <StudioAnalyticsLoader />
    </Suspense>
  );
}
