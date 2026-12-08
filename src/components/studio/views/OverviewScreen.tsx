"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { StudioDeskQueues } from "@/components/studio/StudioDeskQueues";
import { StateNotice } from "@/components/ui/StateNotice";
import { StudioView } from "./StudioView";
import { useStudioProfile } from "./StudioSessionGate";
import { canCreateArticle } from "@/lib/auth/rbac";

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

export function OverviewScreen() {
  const profile = useStudioProfile();
  const canCreate = profile && canCreateArticle(profile);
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

        {canCreate ? (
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
      {canCreate ? (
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
      <StudioView view="overview-counters">
        {({ counters }) => (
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
        )}
      </StudioView>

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

          <StudioView view="overview-queues">
            {(queues) => <StudioDeskQueues {...queues} />}
          </StudioView>
        </section>

        <section aria-labelledby="activity-heading" className="space-y-4 xl:col-span-4">
          <h2
            id="activity-heading"
            className="text-[length:var(--text-h3)] font-semibold leading-[var(--leading-h3)] text-ink-primary"
          >
            نشاط الفريق
          </h2>

          <StudioView view="overview-activity">
            {({ allowActivity, activityRows }) => !allowActivity ? (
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
          </StudioView>
        </section>
      </div>
    </div>
  );
}
