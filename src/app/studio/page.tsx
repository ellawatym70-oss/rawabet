import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { type AttentionArticleRow } from "@/components/studio/StudioAttentionTable";
import { StudioDeskQueues } from "@/components/studio/StudioDeskQueues";
import { StateNotice } from "@/components/ui/StateNotice";
import {
  canCreateArticle,
  canViewAnalytics,
} from "@/lib/auth/rbac";
import { requireEditorialUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

interface ActivityEntry {
  id: string;
  action: string;
  entity_type: string;
  from_status: string | null;
  to_status: string | null;
  created_at: string;
}

const ACTION_LABELS: Record<string, string> = {
  created: "إنشاء",
  updated: "تحديث",
  status_changed: "تغيير حالة",
  published: "نشر",
  archived: "أرشفة",
  frontpage_updated: "تحديث الصفحة الأولى",
  media_uploaded: "رفع وسائط",
};

const QUICK_CREATE_SECTIONS: Array<{
  type: "news" | "investigation" | "article" | "interview" | "story" | "data_report";
  label: string;
}> = [
  { type: "news", label: "خبر" },
  { type: "investigation", label: "تحقيق" },
  { type: "article", label: "مقال" },
  { type: "interview", label: "حوار" },
  { type: "story", label: "قصة" },
  { type: "data_report", label: "تقرير بيانات" },
];

function formatWesternNumber(value: number): string {
  return new Intl.NumberFormat("ar-EG-u-nu-latn").format(value);
}

function formatActivityTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

async function StudioOverviewContent() {
  const auth = await requireEditorialUser("/studio");
  if (auth.status !== "active") {
    return null;
  }

  const profile = auth.profile;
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

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary">
            اليوم — غرفة الأخبار
          </h1>
          <p className="text-[length:var(--text-meta)] text-ink-secondary">
            نظرة مركّزة على المسودات والمواد المنتظرة وآخر تحديثات الفريق.
          </p>
        </div>

        {canCreateArticle(profile) ? (
          <Link
            href="/studio/articles/new"
            className="inline-flex min-h-[44px] lg:min-h-[var(--control-height-studio)] items-center gap-2 rounded-[var(--radius-control)] bg-accent-primary px-4 text-[length:var(--text-meta)] font-medium text-ink-on-accent transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:bg-accent-primary-hover"
          >
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>مادة جديدة</span>
          </Link>
        ) : null}
      </div>

      {/* Quick-Create Section Shortcuts */}
      {canCreateArticle(profile) ? (
        <section
          aria-label="بدء مادة جديدة حسب القسم"
          className="flex flex-wrap items-center gap-2 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated px-4 py-3"
        >
          <span className="me-1 text-[length:var(--text-caption)] font-semibold text-ink-secondary">
            إنشاء سريع:
          </span>
          {QUICK_CREATE_SECTIONS.map((sec) => (
            <Link
              key={sec.type}
              href={`/studio/articles/new?type=${sec.type}`}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[var(--radius-pill)] border border-border-control bg-surface-canvas px-3 py-1 text-[length:var(--text-caption)] font-medium text-ink-primary transition-colors duration-[var(--motion-fast)] hover:border-accent-primary hover:text-accent-primary"
            >
              <Plus size={12} strokeWidth={1.75} aria-hidden="true" />
              <span>{sec.label}</span>
            </Link>
          ))}
        </section>
      ) : null}

      {/* 4 Compact Status Counters in a single hairline strip */}
      <section
        aria-label="ملخص حالة المواد"
        className="grid grid-cols-2 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated lg:grid-cols-4"
      >
        {counters.map((counter, idx) => (
          <div
            key={counter.label}
            className={`flex flex-col gap-1 p-5 ${
              idx < 2 ? "border-b border-border-hairline lg:border-b-0" : ""
            } ${idx % 2 === 0 ? "border-e border-border-hairline" : ""} ${
              idx < 3 ? "lg:border-e lg:border-border-hairline" : "lg:border-e-0"
            }`}
          >
            <span className="text-[length:var(--text-caption)] font-medium text-ink-secondary">
              {counter.label}
            </span>
            <span className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary [font-variant-numeric:tabular-nums]">
              {formatWesternNumber(counter.value)}
            </span>
          </div>
        ))}
      </section>

      {/* Action Queue + Team Activity */}
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
        <section aria-labelledby="attention-heading" className="space-y-4 xl:col-span-8">
          <div className="flex items-center justify-between gap-4">
            <h2
              id="attention-heading"
              className="text-[length:var(--text-h3)] font-semibold leading-[var(--leading-h3)] text-ink-primary"
            >
              طوابير العمل التحريري
            </h2>
            <Link
              href="/studio/articles"
              className="text-[length:var(--text-meta)] font-medium text-accent-primary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary-hover"
            >
              كل المواد
            </Link>
          </div>

          <StudioDeskQueues
            reviewRows={reviewRows}
            scheduledRows={scheduledRows}
            pitchRows={pitchRows}
          />
        </section>

        <section aria-labelledby="activity-heading" className="space-y-4 xl:col-span-4">
          <h2
            id="activity-heading"
            className="text-[length:var(--text-h3)] font-semibold leading-[var(--leading-h3)] text-ink-primary"
          >
            نشاط الفريق
          </h2>

          {!allowActivity ? (
            <div className="rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-5 text-[length:var(--text-meta)] text-ink-secondary">
              عرض سجل النشاط الكامل متاح للمحررين ورئيس التحرير ومدير النظام.
            </div>
          ) : activityRows.length === 0 ? (
            <StateNotice
              variant="empty"
              title="لا نشاط مسجّل بعد"
              description="تُسجّل هنا تحركات النشر والمراجعة والتعديل فور بدء العمل التحريري."
            />
          ) : (
            <ul className="divide-y divide-border-hairline rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated">
              {activityRows.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-start justify-between gap-3 px-4 py-3 text-[length:var(--text-meta)]"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-medium text-ink-primary">
                      {ACTION_LABELS[entry.action] ?? entry.action}
                    </p>
                    <p className="text-[length:var(--text-caption)] text-ink-secondary">
                      <bdi>{entry.entity_type}</bdi>
                      {entry.from_status || entry.to_status
                        ? ` (${entry.from_status ?? "—"} ← ${entry.to_status ?? "—"})`
                        : ""}
                    </p>
                  </div>

                  <time
                    dateTime={entry.created_at}
                    className="shrink-0 text-[length:var(--text-caption)] text-ink-muted [font-variant-numeric:tabular-nums]"
                  >
                    {formatActivityTime(entry.created_at)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export default function StudioPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
          جاري تحميل غرفة الأخبار…
        </div>
      }
    >
      <StudioOverviewContent />
    </Suspense>
  );
}
