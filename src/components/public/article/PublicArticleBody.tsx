import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  BookMarked,
  Clock,
  FileText,
  FlaskConical,
  MessageSquareCheck,
} from "lucide-react";
import {
  EditorialChartView,
  type ChartDataRow,
} from "@/components/studio/editor/EditorialChartView";
import { Badge, type EditorialArticleType } from "@/components/ui/Badge";
import { SectionDivider } from "@/components/ui/SectionDivider";
import { YouTubeFacade } from "@/components/ui/YouTubeFacade";
import type { TipTapNodeLike } from "@/lib/editorial/helpers";
import {
  CALLOUT_VARIANT_META,
  type CalloutVariant,
  type TimelineEntryDraft,
} from "@/lib/editorial/types";
import type { NumeralStyle } from "@/lib/format/arabic";
import {
  formatEditorialNumber,
} from "@/lib/format/arabic";
import {
  sanitizeExternalHref,
} from "@/lib/public/article-helpers";
import { GlossaryPopover } from "./GlossaryPopover";

export interface PublicArticleBodyProps {
  contentJson: Record<string, unknown>;
  numeralStyle?: NumeralStyle;
  datelinePrefix?: string;
}

function renderMarks(
  text: string,
  marks: Array<{ type: string; attrs?: Record<string, unknown> }> | undefined,
  keyPrefix: string
): ReactNode {
  let node: ReactNode = text;
  if (!Array.isArray(marks) || marks.length === 0) {
    return node;
  }

  for (let i = 0; i < marks.length; i++) {
    const mark = marks[i];
    if (!mark) continue;
    if (mark.type === "bold") {
      node = <strong key={`${keyPrefix}-b-${i}`}>{node}</strong>;
    } else if (mark.type === "italic") {
      node = <em key={`${keyPrefix}-i-${i}`}>{node}</em>;
    } else if (mark.type === "underline") {
      node = <span key={`${keyPrefix}-u-${i}`} className="underline">{node}</span>;
    } else if (mark.type === "link") {
      const safeHref = sanitizeExternalHref(
        typeof mark.attrs?.href === "string" ? mark.attrs.href : null
      );
      if (safeHref) {
        node = (
          <a
            key={`${keyPrefix}-a-${i}`}
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="text-accent-primary underline underline-offset-4 transition-colors duration-[var(--motion-fast)] hover:text-accent-primary-hover"
          >
            {node}
          </a>
        );
      }
    }
  }
  return node;
}

function renderInlineNodes(
  content: TipTapNodeLike[] | undefined,
  keyPrefix: string
): ReactNode {
  if (!Array.isArray(content)) return null;

  return content.map((child, idx) => {
    const key = `${keyPrefix}-in-${idx}`;
    if (child.type === "hardBreak") {
      return <br key={key} />;
    }
    if (child.type === "glossaryTerm" && child.attrs) {
      const term = String(child.attrs.term ?? "").trim();
      const explanation = String(child.attrs.explanation ?? "").trim();
      if (!term) return null;
      return <GlossaryPopover key={key} term={term} explanation={explanation} />;
    }
    if (child.type === "text" && typeof child.text === "string") {
      const marks = (
        child as {
          marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
        }
      ).marks;
      return <span key={key}>{renderMarks(child.text, marks, key)}</span>;
    }
    return null;
  });
}

function getCalloutIcon(variant: CalloutVariant) {
  switch (variant) {
    case "methodology":
      return FlaskConical;
    case "evidence":
      return FileText;
    case "right_of_reply":
      return MessageSquareCheck;
    default:
      return BookMarked;
  }
}

function hasTextContent(node: TipTapNodeLike): boolean {
  if (!Array.isArray(node.content)) return false;
  return node.content.some(
    (c) =>
      (c.type === "text" && typeof c.text === "string" && c.text.trim().length > 0) ||
      (c.type === "glossaryTerm" && String(c.attrs?.term ?? "").trim().length > 0)
  );
}

/**
 * Calm RTL Read-mode prose & newsroom rich block renderer.
 */
export function PublicArticleBody({
  contentJson,
  numeralStyle = "arabic_indic",
  datelinePrefix = "",
}: PublicArticleBodyProps) {
  const doc = contentJson as TipTapNodeLike;
  const topNodes = Array.isArray(doc.content) ? doc.content : [];
  const trimmedDateline = datelinePrefix.trim();
  const firstDatelineNodeIdx = trimmedDateline
    ? topNodes.findIndex((n) => n.type === "paragraph" && hasTextContent(n))
    : -1;

  const chapterIndexByTopIdx = new Map<number, number>();
  let totalChapters = 0;
  topNodes.forEach((n, i) => {
    if (n.type === "chapterBreak") {
      const a = n.attrs ?? {};
      const lbl = String(a.label ?? "").trim();
      const ttl = String(a.title ?? "").trim();
      if (lbl || ttl) {
        totalChapters += 1;
        chapterIndexByTopIdx.set(i, totalChapters);
      }
    }
  });

  function renderNodes(
    nodes: TipTapNodeLike[] | undefined,
    prefix: string
  ): ReactNode {
    if (!Array.isArray(nodes)) return null;

    return nodes.map((node, idx) => {
      const key = `${prefix}-${idx}`;
      const attrs = node.attrs ?? {};

      switch (node.type) {
        case "paragraph": {
          const isFirstWithDateline =
            prefix === "article" && idx === firstDatelineNodeIdx;
          return (
            <p
              key={key}
              className="mb-6 font-article text-[length:var(--reader-article-size,var(--text-article))] leading-[var(--leading-article)] text-ink-primary"
            >
              {isFirstWithDateline ? (
                <strong className="font-sans text-[length:var(--text-ui)] font-semibold text-ink-primary">
                  {trimmedDateline} —{" "}
                </strong>
              ) : null}
              {renderInlineNodes(node.content, key)}
            </p>
          );
        }

        case "heading": {
          const level = Number(attrs.level) === 3 ? 3 : 2;
          if (level === 3) {
            return (
              <h3
                key={key}
                className="mt-8 mb-3 font-sans text-[length:var(--text-h3)] font-semibold leading-[var(--leading-h3)] text-ink-primary"
              >
                {renderInlineNodes(node.content, key)}
              </h3>
            );
          }
          return (
            <h2
              key={key}
              className="mt-10 mb-4 font-sans text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary"
            >
              {renderInlineNodes(node.content, key)}
            </h2>
          );
        }

        case "blockquote":
          return (
            <blockquote
              key={key}
              className="my-7 border-s-2 border-accent-primary bg-surface-subtle p-5 font-article text-[length:var(--text-h3)] leading-[var(--leading-article)] text-ink-primary [&>p:last-child]:mb-0"
            >
              {renderNodes(node.content, `${key}-bq`)}
            </blockquote>
          );

        case "bulletList":
          return (
            <ul
              key={key}
              className="mb-6 list-disc space-y-2.5 ps-6 font-article text-[length:var(--reader-article-size,var(--text-article))] leading-[var(--leading-article)] text-ink-primary [&>li>p]:mb-1"
            >
              {renderNodes(node.content, `${key}-ul`)}
            </ul>
          );

        case "orderedList":
          return (
            <ol
              key={key}
              className="mb-6 list-decimal space-y-2.5 ps-6 font-article text-[length:var(--reader-article-size,var(--text-article))] leading-[var(--leading-article)] text-ink-primary [&>li>p]:mb-1"
            >
              {renderNodes(node.content, `${key}-ol`)}
            </ol>
          );

        case "listItem":
          return <li key={key}>{renderNodes(node.content, `${key}-li`)}</li>;

        case "image":
        case "editorialImage": {
          const src = String(attrs.src ?? "").trim();
          const alt = String(attrs.alt ?? "").trim();
          const caption = String(attrs.caption ?? "").trim();
          const credit = String(attrs.credit ?? "").trim();
          const isWide = attrs.layout === "wide";
          const focalX = typeof attrs.focalX === "number" ? attrs.focalX : 0.5;
          const focalY = typeof attrs.focalY === "number" ? attrs.focalY : 0.5;
          if (!src) return null;

          const isOptimizedHost =
            src.startsWith("/") ||
            src.includes(".supabase.co/") ||
            src.includes("i.ytimg.com/");

          return (
            <figure
              key={key}
              className={
                isWide
                  ? "my-8 space-y-2.5 lg:-mx-28"
                  : "my-7 space-y-2.5"
              }
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle">
                <Image
                  src={src}
                  alt={alt || "صورة تحريرية"}
                  fill
                  sizes={
                    isWide
                      ? "(max-width: 1024px) 100vw, 920px"
                      : "(max-width: 768px) 100vw, 680px"
                  }
                  loading="lazy"
                  decoding="async"
                  unoptimized={!isOptimizedHost}
                  className="object-cover"
                  style={{
                    objectPosition: `${Math.round(focalX * 100)}% ${Math.round(focalY * 100)}%`,
                  }}
                />
              </div>
              {caption || credit ? (
                <figcaption className="flex flex-wrap items-baseline justify-between gap-2 text-[length:var(--text-caption)] leading-[var(--leading-caption)]">
                  {caption ? (
                    <span className="text-ink-secondary">{caption}</span>
                  ) : (
                    <span />
                  )}
                  {credit ? (
                    <span className="text-ink-muted">
                      المصدر / تصوير: {credit}
                    </span>
                  ) : null}
                </figcaption>
              ) : null}
            </figure>
          );
        }

        case "chapterBreak": {
          const label = String(attrs.label ?? "").trim();
          const chapterTitle = String(attrs.title ?? "").trim();
          if (!label && !chapterTitle) return null;
          const chapterIdx =
            prefix === "article" ? (chapterIndexByTopIdx.get(idx) ?? idx + 1) : idx + 1;
          const chapterId = `chapter-${chapterIdx}`;
          return (
            <section
              key={key}
              id={chapterId}
              aria-labelledby={`${chapterId}-title`}
              className="mt-12 mb-6 scroll-mt-24 border-t border-border-hairline pt-7"
            >
              {label ? (
                <p className="mb-1.5 font-sans text-[length:var(--text-caption)] font-semibold text-accent-primary">
                  {label}
                </p>
              ) : null}
              <h2
                id={`${chapterId}-title`}
                className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary"
              >
                {chapterTitle || label}
              </h2>
            </section>
          );
        }

        case "calloutBox": {
          const rawVar = String(attrs.variant ?? "context") as CalloutVariant;
          const variant: CalloutVariant =
            rawVar in CALLOUT_VARIANT_META ? rawVar : "context";
          const Icon = getCalloutIcon(variant);
          const title = String(attrs.title ?? "").trim();
          const body = String(attrs.body ?? "").trim();
          const sourceLabel = String(attrs.sourceLabel ?? "").trim();
          const safeUrl = sanitizeExternalHref(
            typeof attrs.sourceUrl === "string" ? attrs.sourceUrl : null
          );

          return (
            <aside
              key={key}
              aria-label={title || CALLOUT_VARIANT_META[variant].label}
              className="my-7 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5"
            >
              <p className="mb-2 inline-flex items-center gap-1.5 font-sans text-[length:var(--text-caption)] font-semibold text-accent-primary">
                <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{CALLOUT_VARIANT_META[variant].label}</span>
              </p>
              {title ? (
                <h3 className="font-sans text-[length:var(--text-h3)] font-semibold text-ink-primary">
                  {title}
                </h3>
              ) : null}
              {body ? (
                <p className="mt-2 whitespace-pre-wrap font-sans text-[length:var(--text-meta)] leading-[var(--leading-ui)] text-ink-secondary">
                  {body}
                </p>
              ) : null}
              {sourceLabel ? (
                <p className="mt-3 font-sans text-[length:var(--text-caption)] text-ink-muted">
                  المرجع:{" "}
                  {safeUrl ? (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="text-accent-primary underline underline-offset-4"
                    >
                      {sourceLabel}
                    </a>
                  ) : (
                    sourceLabel
                  )}
                </p>
              ) : null}
            </aside>
          );
        }

        case "timelineBlock": {
          const tlItems = Array.isArray(attrs.items)
            ? (attrs.items as TimelineEntryDraft[])
            : [];
          if (tlItems.length === 0) return null;
          return (
            <section
              key={key}
              className="my-7 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5"
            >
              <h3 className="mb-4 flex items-center gap-2 font-sans text-[length:var(--text-h3)] font-semibold text-ink-primary">
                <Clock size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>{String(attrs.title ?? "التسلسل الزمني")}</span>
              </h3>
              <ol className="space-y-4 border-s border-border-control ps-4">
                {tlItems.map((it, itemIdx) => (
                  <li key={itemIdx} className="space-y-1">
                    {it.date ? (
                      <p className="font-sans text-[length:var(--text-caption)] font-semibold text-accent-primary">
                        {it.date}
                      </p>
                    ) : null}
                    {it.heading ? (
                      <p className="font-sans text-[length:var(--text-meta)] font-semibold text-ink-primary">
                        {it.heading}
                      </p>
                    ) : null}
                    {it.detail ? (
                      <p className="font-sans text-[length:var(--text-caption)] leading-[var(--leading-meta)] text-ink-secondary">
                        {it.detail}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ol>
            </section>
          );
        }

        case "dataChartBlock": {
          const chartRows = Array.isArray(attrs.rows)
            ? (attrs.rows as ChartDataRow[])
            : [];
          const safeUrl = sanitizeExternalHref(
            typeof attrs.sourceUrl === "string" ? attrs.sourceUrl : null
          );
          return (
            <div key={key} className="my-8">
              <EditorialChartView
                title={String(attrs.title ?? "")}
                chartType={attrs.chartType === "line" ? "line" : "bar"}
                unit={String(attrs.unit ?? "")}
                sourceName={String(attrs.sourceName ?? "")}
                sourceUrl={safeUrl ?? undefined}
                rows={chartRows}
              />
            </div>
          );
        }

        case "pullStatBlock": {
          const value = String(attrs.value ?? "").trim();
          const label = String(attrs.label ?? "").trim();
          const sourceName = String(attrs.sourceName ?? "").trim();
          const safeUrl = sanitizeExternalHref(
            typeof attrs.sourceUrl === "string" ? attrs.sourceUrl : null
          );
          return (
            <aside
              key={key}
              className="my-7 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5"
            >
              <p
                className={`font-article text-[length:var(--text-h1)] font-bold text-accent-primary ${
                  numeralStyle === "western" ? "[font-variant-numeric:tabular-nums]" : ""
                }`}
              >
                <bdi>{value}</bdi>
              </p>
              {label ? (
                <p className="mt-1.5 font-sans text-[length:var(--text-ui)] font-medium text-ink-primary">
                  {label}
                </p>
              ) : null}
              {sourceName ? (
                <p className="mt-2 font-sans text-[length:var(--text-caption)] text-ink-secondary">
                  المصدر:{" "}
                  {safeUrl ? (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="text-accent-primary underline underline-offset-4"
                    >
                      {sourceName}
                    </a>
                  ) : (
                    sourceName
                  )}
                </p>
              ) : null}
            </aside>
          );
        }

        case "qaBlock": {
          const speaker = String(attrs.speaker ?? "").trim();
          const question = String(attrs.question ?? "").trim();
          const answer = String(attrs.answer ?? "").trim();
          return (
            <div
              key={key}
              className="my-7 space-y-3 border-y border-border-hairline py-5"
            >
              {question ? (
                <p className="font-sans text-[length:var(--text-ui)] font-semibold leading-[var(--leading-ui)] text-ink-primary">
                  <span className="text-accent-primary">س: </span>
                  {question}
                </p>
              ) : null}
              {speaker ? (
                <p className="font-sans text-[length:var(--text-caption)] font-medium text-ink-muted">
                  {speaker}
                </p>
              ) : null}
              {answer ? (
                <p className="font-article text-[length:var(--reader-article-size,var(--text-article))] leading-[var(--leading-article)] text-ink-primary">
                  <span className="font-sans text-[length:var(--text-meta)] font-semibold text-accent-calm">
                    ج:{" "}
                  </span>
                  {answer}
                </p>
              ) : null}
            </div>
          );
        }

        case "relatedArticleBlock": {
          const targetSlug = String(attrs.slug ?? "").trim();
          const relTitle = String(attrs.title ?? "").trim();
          const relType = String(attrs.type ?? "article") as EditorialArticleType;
          if (!relTitle) return null;
          return (
            <aside
              key={key}
              className="my-7 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-4"
            >
              <div className="mb-1.5 flex items-center gap-2 font-sans">
                <span className="text-[length:var(--text-caption)] font-semibold text-accent-primary">
                  اقرأ أيضاً في روابط
                </span>
                <Badge variant="contentType" articleType={relType} />
              </div>
              {targetSlug ? (
                <Link
                  href={`/articles/${encodeURIComponent(targetSlug)}`}
                  className="inline-flex items-center gap-2 font-article text-[length:var(--text-h3)] font-bold text-ink-primary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                >
                  <span>{relTitle}</span>
                  <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
                </Link>
              ) : (
                <p className="font-article text-[length:var(--text-h3)] font-bold text-ink-primary">
                  {relTitle}
                </p>
              )}
            </aside>
          );
        }

        case "youtubeBlock":
          return (
            <YouTubeFacade
              key={key}
              className="my-7"
              urlOrId={String(attrs.videoId ?? "")}
              title={String(attrs.title ?? "مقطع فيديو")}
              caption={String(attrs.caption ?? "")}
            />
          );

        case "editorialDivider":
          return <SectionDivider key={key} />;

        default:
          return null;
      }
    });
  }

  return (
    <div
      id="rawabet-article-prose"
      className="rawabet-read-prose mx-auto w-full text-start"
      style={{ maxWidth: "var(--measure-article-max)" }}
    >
      {renderNodes(topNodes, "article")}
      {trimmedDateline && firstDatelineNodeIdx === -1 ? (
        <p className="font-sans text-[length:var(--text-caption)] font-semibold text-ink-muted">
          {formatEditorialNumber(0, numeralStyle) ? trimmedDateline : trimmedDateline}
        </p>
      ) : null}
    </div>
  );
}
