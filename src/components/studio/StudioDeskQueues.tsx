"use client";

import { useState } from "react";
import {
  StudioAttentionTable,
  type AttentionArticleRow,
} from "@/components/studio/StudioAttentionTable";
import { cn } from "@/lib/cn";

export interface StudioDeskQueuesProps {
  reviewRows: AttentionArticleRow[];
  scheduledRows: AttentionArticleRow[];
  pitchRows: AttentionArticleRow[];
}

type DeskQueueKey = "review" | "scheduled" | "pitch";

function formatWesternCount(value: number): string {
  return new Intl.NumberFormat("ar-EG-u-nu-latn").format(value);
}

/**
 * Segmented editorial workflow queue on the Newsroom Desk:
 * splits items needing review, scheduled publications, and early pitches.
 */
export function StudioDeskQueues({
  reviewRows,
  scheduledRows,
  pitchRows,
}: StudioDeskQueuesProps) {
  const [activeQueue, setActiveQueue] = useState<DeskQueueKey>("review");

  const tabs: Array<{
    key: DeskQueueKey;
    label: string;
    count: number;
  }> = [
    { key: "review", label: "يحتاج مراجعة", count: reviewRows.length },
    { key: "scheduled", label: "مجدول للنشر", count: scheduledRows.length },
    { key: "pitch", label: "مقترحات الأفكار", count: pitchRows.length },
  ];

  const activeConfig: Record<
    DeskQueueKey,
    {
      rows: AttentionArticleRow[];
      emptyTitle: string;
      emptyDescription: string;
    }
  > = {
    review: {
      rows: reviewRows,
      emptyTitle: "لا مواد تنتظر المراجعة الآن",
      emptyDescription:
        "عند إرسال أي مادة للمراجعة أو طلب تعديلها ستظهر في هذه القائمة مباشرة.",
    },
    scheduled: {
      rows: scheduledRows,
      emptyTitle: "لا مواد مجدولة للنشر حالياً",
      emptyDescription:
        "المواد الجاهزة التي حُدّد لها موعد نشر قادم ستظهر هنا بالترتيب.",
    },
    pitch: {
      rows: pitchRows,
      emptyTitle: "لا مقترحات أفكار مسجّلة",
      emptyDescription:
        "استخدم خيار الفكرة الجديدة لتسجيل زاوية أو مشروع مادة قبل بدء التحرير الكامل.",
    },
  };

  const current = activeConfig[activeQueue];

  return (
    <div className="space-y-3">
      <div
        role="tablist"
        aria-label="قوائم المتابعة التحريرية"
        className="inline-flex flex-wrap gap-1.5 rounded-[var(--radius-container)] border border-border-hairline bg-surface-subtle p-1"
      >
        {tabs.map((tab) => {
          const isSelected = activeQueue === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveQueue(tab.key)}
              className={cn(
                "inline-flex min-h-[38px] items-center gap-2 rounded-[var(--radius-control)] px-3 py-1.5 text-[length:var(--text-meta)] font-medium transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)]",
                isSelected
                  ? "bg-surface-elevated text-ink-primary shadow-[var(--shadow-subtle)]"
                  : "text-ink-secondary hover:text-ink-primary"
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  "rounded-[var(--radius-pill)] px-2 py-0.5 text-[length:var(--text-caption)] [font-variant-numeric:tabular-nums]",
                  isSelected
                    ? "bg-accent-primary/12 text-accent-primary"
                    : "bg-surface-canvas text-ink-muted"
                )}
              >
                {formatWesternCount(tab.count)}
              </span>
            </button>
          );
        })}
      </div>

      <StudioAttentionTable
        rows={current.rows}
        emptyTitle={current.emptyTitle}
        emptyDescription={current.emptyDescription}
      />
    </div>
  );
}
