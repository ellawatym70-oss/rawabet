import type { ReactNode } from "react";
import {
  AlertCircle,
  Archive,
  BarChart2,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  FileSearch,
  FileText,
  Lightbulb,
  MessageSquareQuote,
  Newspaper,
  PenLine,
} from "lucide-react";
import { cn } from "@/lib/cn";

export type EditorialArticleType =
  | "news"
  | "article"
  | "investigation"
  | "interview"
  | "story"
  | "data_report";

export type EditorialArticleStatus =
  | "pitch"
  | "draft"
  | "in_review"
  | "changes_requested"
  | "ready"
  | "scheduled"
  | "published"
  | "archived";

export const ARTICLE_TYPE_META: Record<
  EditorialArticleType,
  { label: string; Icon: typeof FileText; emphasized?: boolean }
> = {
  news: { label: "خبر", Icon: Newspaper },
  article: { label: "مقال", Icon: FileText },
  investigation: { label: "تحقيق", Icon: FileSearch, emphasized: true },
  interview: { label: "حوار", Icon: MessageSquareQuote },
  story: { label: "قصة", Icon: BookOpen },
  data_report: { label: "تقرير بيانات", Icon: BarChart2 },
};

export const ARTICLE_STATUS_META: Record<
  EditorialArticleStatus,
  { label: string; Icon: typeof Clock; toneClass: string }
> = {
  pitch: {
    label: "فكرة",
    Icon: Lightbulb,
    toneClass: "text-ink-secondary",
  },
  draft: {
    label: "مسودة",
    Icon: PenLine,
    toneClass: "text-ink-secondary",
  },
  in_review: {
    label: "قيد المراجعة",
    Icon: Clock,
    toneClass: "text-status-warning",
  },
  changes_requested: {
    label: "مطلوب تعديل",
    Icon: AlertCircle,
    toneClass: "text-status-warning",
  },
  ready: {
    label: "جاهز للنشر",
    Icon: CheckCircle2,
    toneClass: "text-accent-calm",
  },
  scheduled: {
    label: "مجدول",
    Icon: CalendarClock,
    toneClass: "text-ink-primary",
  },
  published: {
    label: "منشور",
    Icon: Check,
    toneClass: "text-accent-calm",
  },
  archived: {
    label: "مؤرشف",
    Icon: Archive,
    toneClass: "text-ink-muted",
  },
};

export type BadgeProps =
  | {
      variant?: "axis";
      children: ReactNode;
      className?: string;
    }
  | {
      variant: "contentType";
      articleType: EditorialArticleType;
      className?: string;
    }
  | {
      variant: "status";
      status: EditorialArticleStatus;
      className?: string;
    };

export function Badge(props: BadgeProps) {
  if (props.variant === "contentType") {
    const meta = ARTICLE_TYPE_META[props.articleType];
    const Icon = meta.Icon;

    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-border-hairline bg-surface-subtle px-2.5 py-1 text-[length:var(--text-caption)] font-medium leading-[var(--leading-caption)]",
          meta.emphasized ? "text-accent-primary" : "text-ink-secondary",
          props.className
        )}
      >
        <Icon size={14} strokeWidth={1.5} aria-hidden="true" />
        <span>{meta.label}</span>
      </span>
    );
  }

  if (props.variant === "status") {
    const meta = ARTICLE_STATUS_META[props.status];
    const Icon = meta.Icon;

    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-border-hairline bg-surface-elevated px-2.5 py-1 text-[length:var(--text-caption)] font-medium leading-[var(--leading-caption)]",
          meta.toneClass,
          props.className
        )}
      >
        <Icon size={14} strokeWidth={1.5} aria-hidden="true" />
        <span>{meta.label}</span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[var(--radius-pill)] border border-border-hairline bg-surface-subtle px-3 py-1 text-[length:var(--text-caption)] font-medium leading-[var(--leading-caption)] text-ink-secondary",
        props.className
      )}
    >
      {props.children}
    </span>
  );
}
