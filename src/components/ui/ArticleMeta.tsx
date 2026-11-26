import { Clock } from "lucide-react";
import { cn } from "@/lib/cn";
import { Badge, type EditorialArticleType } from "./Badge";

export interface ArticleMetaProps {
  articleType?: EditorialArticleType;
  authorName: string;
  publishedAt?: string | Date;
  readingTimeMin?: number;
  numeralStyle?: "arabic_indic" | "western";
  showTypeBadge?: boolean;
  className?: string;
}

function formatArabicDate(
  value: string | Date,
  numeralStyle: "arabic_indic" | "western"
): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const locale = numeralStyle === "western" ? "ar-EG-u-nu-latn" : "ar-EG";
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

function formatMinutes(
  minutes: number,
  numeralStyle: "arabic_indic" | "western"
): string {
  const safe = Math.max(1, Math.round(minutes));
  const locale = numeralStyle === "western" ? "ar-EG-u-nu-latn" : "ar-EG";
  const formatted = new Intl.NumberFormat(locale).format(safe);
  return `${formatted} د قراءة`;
}

export function ArticleMeta({
  articleType,
  authorName,
  publishedAt,
  readingTimeMin,
  numeralStyle = "arabic_indic",
  showTypeBadge = true,
  className,
}: ArticleMetaProps) {
  const formattedDate = publishedAt
    ? formatArabicDate(publishedAt, numeralStyle)
    : "";
  const isoDate =
    publishedAt instanceof Date
      ? publishedAt.toISOString()
      : publishedAt
        ? new Date(publishedAt).toISOString()
        : undefined;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-2 text-[length:var(--text-meta)] leading-[var(--leading-meta)] text-ink-secondary",
        numeralStyle === "western" && "[font-variant-numeric:tabular-nums]",
        className
      )}
    >
      {showTypeBadge && articleType ? (
        <Badge variant="contentType" articleType={articleType} />
      ) : null}

      <span className="font-medium text-ink-primary">
        <bdi>{authorName}</bdi>
      </span>

      {formattedDate ? (
        <time dateTime={isoDate} className="text-ink-muted">
          {formattedDate}
        </time>
      ) : null}

      {typeof readingTimeMin === "number" ? (
        <span className="inline-flex items-center gap-1.5 text-ink-muted">
          <Clock size={14} strokeWidth={1.5} aria-hidden="true" />
          <span>{formatMinutes(readingTimeMin, numeralStyle)}</span>
        </span>
      ) : null}
    </div>
  );
}
