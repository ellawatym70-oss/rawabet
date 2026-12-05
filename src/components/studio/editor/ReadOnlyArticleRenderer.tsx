"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Clock,
  ExternalLink,
  FileText,
  FlaskConical,
  ListChecks,
  MessageSquareCheck,
} from "lucide-react";
import { ArticleMeta } from "@/components/ui/ArticleMeta";
import { Badge, type EditorialArticleType } from "@/components/ui/Badge";
import { SectionDivider } from "@/components/ui/SectionDivider";
import { YouTubeFacade } from "@/components/ui/YouTubeFacade";
import type { TipTapNodeLike } from "@/lib/editorial/helpers";
import { getMediaPublicUrl } from "@/lib/editorial/media-url";
import {
  SOURCE_KIND_LABELS,
  type ArticleSourceInput,
  type ArticleTypeData,
  type MediaAssetRow,
} from "@/lib/editorial/types";
import {
  EditorialChartView,
  type ChartDataRow,
} from "./EditorialChartView";
import {
  CALLOUT_VARIANT_META,
  type CalloutVariant,
  type TimelineEntryDraft,
} from "./NewsroomBlockModals";

interface PreviewRendererProps {
  kicker?: string;
  title: string;
  subtitle: string;
  type: EditorialArticleType;
  authorName: string;
  readingTimeMin: number;
  coverMedia: MediaAssetRow | null;
  typeData?: ArticleTypeData;
  contentJson: Record<string, unknown>;
  sources: ArticleSourceInput[];
  viewportWidthClass: string;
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
    } else if (mark.type === "link" && typeof mark.attrs?.href === "string") {
      node = (
        <a
          key={`${keyPrefix}-a-${i}`}
          href={mark.attrs.href}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="text-accent-primary underline underline-offset-4"
        >
          {node}
        </a>
      );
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
      const term = String(child.attrs.term ?? "");
      const explanation = String(child.attrs.explanation ?? "");
      return (
        <span
          key={key}
          title={explanation || term}
          className="underline decoration-dotted decoration-accent-primary underline-offset-4"
        >
          {term}
        </span>
      );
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

function renderBlockNodes(
  nodes: TipTapNodeLike[] | undefined,
  prefix: string
): ReactNode {
  if (!Array.isArray(nodes)) return null;

  return nodes.map((node, idx) => {
    const key = `${prefix}-${idx}`;
    const attrs = node.attrs ?? {};

    switch (node.type) {
      case "paragraph":
        return (
          <p
            key={key}
            className="mb-5 font-article text-[length:var(--text-article)] leading-[var(--leading-article)] text-ink-primary"
          >
            {renderInlineNodes(node.content, key)}
          </p>
        );
      case "heading": {
        const level = Number(attrs.level) === 3 ? 3 : 2;
        if (level === 3) {
          return (
            <h3
              key={key}
              className="mt-7 mb-3 text-[length:var(--text-h3)] font-semibold leading-[var(--leading-h3)] text-ink-primary"
            >
              {renderInlineNodes(node.content, key)}
            </h3>
          );
        }
        return (
          <h2
            key={key}
            className="mt-9 mb-4 text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary"
          >
            {renderInlineNodes(node.content, key)}
          </h2>
        );
      }
      case "blockquote":
        return (
          <blockquote
            key={key}
            className="my-6 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5 font-article text-[length:var(--text-h3)] leading-[var(--leading-article)] text-ink-primary"
          >
            {renderBlockNodes(node.content, key)}
          </blockquote>
        );
      case "bulletList":
        return (
          <ul
            key={key}
            className="mb-5 list-disc space-y-2 ps-6 font-article text-[length:var(--text-article)] leading-[var(--leading-article)] text-ink-primary"
          >
            {renderBlockNodes(node.content, key)}
          </ul>
        );
      case "orderedList":
        return (
          <ol
            key={key}
            className="mb-5 list-decimal space-y-2 ps-6 font-article text-[length:var(--text-article)] leading-[var(--leading-article)] text-ink-primary"
          >
            {renderBlockNodes(node.content, key)}
          </ol>
        );
      case "listItem":
        return <li key={key}>{renderBlockNodes(node.content, key)}</li>;
      case "image":
      case "editorialImage": {
        const src = String(attrs.src ?? "");
        const alt = String(attrs.alt ?? "");
        const caption = String(attrs.caption ?? "");
        const credit = String(attrs.credit ?? "");
        const isWide = attrs.layout === "wide";
        const focalX = typeof attrs.focalX === "number" ? attrs.focalX : 0.5;
        const focalY = typeof attrs.focalY === "number" ? attrs.focalY : 0.5;
        if (!src) return null;
        return (
          <figure key={key} className={`my-6 space-y-2 ${isWide ? "md:-mx-6" : ""}`}>
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-media)] bg-surface-subtle">
              <Image
                src={src}
                alt={alt || "صورة"}
                fill
                sizes={isWide ? "820px" : "680px"}
                className="object-cover"
                style={{
                  objectPosition: `${Math.round(focalX * 100)}% ${Math.round(focalY * 100)}%`,
                }}
              />
            </div>
            {caption || credit ? (
              <figcaption className="space-y-1 text-[length:var(--text-caption)] leading-[var(--leading-caption)]">
                {caption ? <p className="text-ink-primary">{caption}</p> : null}
                {credit ? (
                  <p className="text-ink-muted">المصدر / تصوير: {credit}</p>
                ) : null}
              </figcaption>
            ) : null}
          </figure>
        );
      }
      case "chapterBreak": {
        const label = String(attrs.label ?? "");
        const chapterTitle = String(attrs.title ?? "");
        return (
          <div key={key} className="my-8 border-t border-border-hairline pt-6">
            {label ? (
              <p className="text-[length:var(--text-caption)] font-semibold text-accent-primary">
                {label}
              </p>
            ) : null}
            <h2 className="font-article text-[length:var(--text-h2)] font-bold leading-[var(--leading-h2)] text-ink-primary">
              {chapterTitle}
            </h2>
          </div>
        );
      }
      case "calloutBox": {
        const rawVar = String(attrs.variant ?? "context") as CalloutVariant;
        const variant: CalloutVariant =
          rawVar in CALLOUT_VARIANT_META ? rawVar : "context";
        const Icon = getCalloutIcon(variant);
        const sourceLabel = String(attrs.sourceLabel ?? "");
        const sourceUrl = String(attrs.sourceUrl ?? "");
        return (
          <aside
            key={key}
            className="my-6 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5"
          >
            <p className="mb-2 inline-flex items-center gap-1.5 text-[length:var(--text-caption)] font-semibold text-accent-primary">
              <Icon size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>{CALLOUT_VARIANT_META[variant].label}</span>
            </p>
            <h3 className="text-[length:var(--text-h3)] font-semibold text-ink-primary">
              {String(attrs.title ?? "")}
            </h3>
            <p className="mt-2 whitespace-pre-wrap text-[length:var(--text-meta)] leading-[var(--leading-meta)] text-ink-secondary">
              {String(attrs.body ?? "")}
            </p>
            {sourceLabel ? (
              <p className="mt-3 text-[length:var(--text-caption)] text-ink-muted">
                المرجع:{" "}
                {sourceUrl ? (
                  <a
                    href={sourceUrl}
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
        return (
          <section
            key={key}
            className="my-6 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5"
          >
            <h3 className="mb-4 flex items-center gap-2 text-[length:var(--text-h3)] font-semibold text-ink-primary">
              <Clock size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>{String(attrs.title ?? "التسلسل الزمني")}</span>
            </h3>
            <ol className="space-y-4 border-s border-border-control ps-4">
              {tlItems.map((it, itemIdx) => (
                <li key={itemIdx} className="space-y-1">
                  {it.date ? (
                    <p className="text-[length:var(--text-caption)] font-semibold text-accent-primary">
                      {it.date}
                    </p>
                  ) : null}
                  {it.heading ? (
                    <p className="text-[length:var(--text-meta)] font-semibold text-ink-primary">
                      {it.heading}
                    </p>
                  ) : null}
                  {it.detail ? (
                    <p className="text-[length:var(--text-caption)] text-ink-secondary">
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
        return (
          <div key={key} className="my-6">
            <EditorialChartView
              title={String(attrs.title ?? "")}
              chartType={attrs.chartType === "line" ? "line" : "bar"}
              unit={String(attrs.unit ?? "")}
              sourceName={String(attrs.sourceName ?? "")}
              sourceUrl={String(attrs.sourceUrl ?? "")}
              rows={chartRows}
            />
          </div>
        );
      }
      case "relatedArticleBlock":
        return (
          <aside
            key={key}
            className="my-6 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-4"
          >
            <div className="mb-1.5 flex items-center gap-2">
              <span className="text-[length:var(--text-caption)] font-semibold text-accent-primary">
                اقرأ أيضاً في روابط
              </span>
              <Badge
                variant="contentType"
                articleType={
                  String(attrs.type ?? "article") as EditorialArticleType
                }
              />
            </div>
            <p className="flex items-center gap-2 font-article text-[length:var(--text-h3)] font-bold text-ink-primary">
              <span>{String(attrs.title ?? "")}</span>
              <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
            </p>
          </aside>
        );
      case "youtubeBlock":
        return (
          <YouTubeFacade
            key={key}
            className="my-6"
            urlOrId={String(attrs.videoId ?? "")}
            title={String(attrs.title ?? "مقطع فيديو")}
            caption={String(attrs.caption ?? "")}
          />
        );
      case "pullStatBlock": {
        const sourceUrl = String(attrs.sourceUrl ?? "");
        const sourceName = String(attrs.sourceName ?? "");
        return (
          <aside
            key={key}
            className="my-6 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5"
          >
            <p className="font-article text-[length:var(--text-h1)] font-bold text-accent-primary [font-variant-numeric:tabular-nums]">
              <bdi>{String(attrs.value ?? "")}</bdi>
            </p>
            <p className="mt-1.5 text-[length:var(--text-ui)] font-medium text-ink-primary">
              {String(attrs.label ?? "")}
            </p>
            {sourceName ? (
              <p className="mt-2 text-[length:var(--text-caption)] text-ink-secondary">
                المصدر:{" "}
                {sourceUrl ? (
                  <a
                    href={sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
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
        const speaker = String(attrs.speaker ?? "");
        return (
          <div
            key={key}
            className="my-6 space-y-2.5 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5"
          >
            <p className="font-sans text-[length:var(--text-ui)] font-semibold text-ink-primary">
              <span className="text-accent-primary">س: </span>
              {String(attrs.question ?? "")}
            </p>
            {speaker ? (
              <p className="text-[length:var(--text-caption)] font-medium text-ink-secondary">
                {speaker}
              </p>
            ) : null}
            <p className="font-article text-[length:var(--text-article)] leading-[var(--leading-article)] text-ink-primary">
              <span className="font-sans text-[length:var(--text-meta)] font-semibold text-accent-calm">
                ج:{" "}
              </span>
              {String(attrs.answer ?? "")}
            </p>
          </div>
        );
      }
      case "editorialDivider":
        return <SectionDivider key={key} />;
      default:
        return null;
    }
  });
}

export function ReadOnlyArticleRenderer({
  kicker,
  title,
  subtitle,
  type,
  authorName,
  readingTimeMin,
  coverMedia,
  typeData,
  contentJson,
  sources,
  viewportWidthClass,
}: PreviewRendererProps) {
  const doc = contentJson as TipTapNodeLike;
  const validSources = sources.filter((s) => s.title.trim().length > 0);
  const highlights = Array.isArray(typeData?.highlights)
    ? typeData.highlights.filter((h) => h.trim().length > 0)
    : [];

  const chapters = (Array.isArray(doc.content) ? doc.content : [])
    .filter((n) => n.type === "chapterBreak" && typeof n.attrs?.title === "string")
    .map((n, idx) => ({
      idx,
      label: String(n.attrs?.label ?? ""),
      title: String(n.attrs?.title ?? ""),
    }));

  return (
    <div className="rounded-[var(--radius-container)] border border-border-hairline bg-surface-canvas p-4 md:p-6">
      <div
        className={`mx-auto w-full rounded-[var(--radius-callout)] border border-border-hairline bg-surface-canvas p-4 md:p-6 ${viewportWidthClass}`}
      >
        <div className="mx-auto max-w-[var(--measure-article-max)] space-y-6">
          <header className="space-y-4">
            <h1 className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary">
              {kicker?.trim() ? (
                <span className="me-2 text-[length:var(--text-meta)] font-semibold text-accent-primary">
                  {kicker.trim()} ·
                </span>
              ) : null}
              {title.trim() || "عنوان المسودة"}
            </h1>

            {subtitle.trim() ? (
              <p className="text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
                {subtitle.trim()}
              </p>
            ) : null}

            <ArticleMeta
              articleType={type}
              authorName={authorName}
              readingTimeMin={readingTimeMin}
              numeralStyle="arabic_indic"
            />

            {type === "news" && typeData?.location ? (
              <p className="text-[length:var(--text-caption)] font-semibold text-ink-secondary">
                المكان: {typeData.location}
                {typeData.update_note ? ` — تحديث: ${typeData.update_note}` : ""}
              </p>
            ) : null}
          </header>

          {coverMedia ? (
            <figure className="space-y-2">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-media)] bg-surface-subtle">
                <Image
                  src={getMediaPublicUrl(coverMedia.storage_path)}
                  alt={coverMedia.alt_text}
                  fill
                  sizes="680px"
                  className="object-cover"
                  style={{
                    objectPosition: `${Math.round(coverMedia.focal_x * 100)}% ${Math.round(coverMedia.focal_y * 100)}%`,
                  }}
                />
              </div>
              {coverMedia.caption || coverMedia.credit ? (
                <figcaption className="flex flex-wrap justify-between gap-2 text-[length:var(--text-caption)] text-ink-secondary">
                  <span>{coverMedia.caption}</span>
                  {coverMedia.credit ? (
                    <span className="text-ink-muted">
                      المصدر / تصوير: {coverMedia.credit}
                    </span>
                  ) : null}
                </figcaption>
              ) : null}
            </figure>
          ) : null}

          {highlights.length > 0 ? (
            <aside
              aria-label="أبرز النقاط"
              className="space-y-2 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-4"
            >
              <p className="flex items-center gap-1.5 text-[length:var(--text-meta)] font-semibold text-ink-primary">
                <ListChecks size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>أبرز النقاط</span>
              </p>
              <ul className="list-disc space-y-1.5 ps-5 text-[length:var(--text-meta)] text-ink-secondary">
                {highlights.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </aside>
          ) : null}

          {chapters.length > 0 ? (
            <nav
              aria-label="فهرس الفصول"
              className="rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-4"
            >
              <p className="mb-2 text-[length:var(--text-caption)] font-semibold text-ink-secondary">
                فصول المادة ({chapters.length})
              </p>
              <ul className="space-y-1 text-[length:var(--text-meta)] text-ink-primary">
                {chapters.map((c) => (
                  <li key={c.idx}>
                    {c.label ? `${c.label}: ` : ""}
                    {c.title}
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}

          {type === "interview" && typeData?.guest_name ? (
            <aside className="flex flex-wrap items-center gap-4 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-4">
              {typeData.guest_media_url ? (
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-[var(--radius-media)] bg-surface-canvas">
                  <Image
                    src={typeData.guest_media_url}
                    alt={typeData.guest_name}
                    fill
                    sizes="64px"
                    className="object-cover"
                  />
                </div>
              ) : null}
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-[length:var(--text-meta)] font-semibold text-ink-primary">
                  الضيف: {typeData.guest_name}
                </p>
                {typeData.guest_role ? (
                  <p className="text-[length:var(--text-caption)] text-ink-secondary">
                    {typeData.guest_role}
                  </p>
                ) : null}
                {typeData.guest_bio ? (
                  <p className="text-[length:var(--text-caption)] text-ink-muted">
                    {typeData.guest_bio}
                  </p>
                ) : null}
              </div>
            </aside>
          ) : null}

          {type === "article" && typeData?.show_opinion_disclaimer ? (
            <p className="rounded-[var(--radius-control)] border border-border-hairline bg-surface-subtle px-3.5 py-2.5 text-[length:var(--text-caption)] text-ink-secondary">
              ملاحظة تحريرية: يعبّر هذا المقال عن تحليل ورأي كاتبه ولا يمثل بالضرورة الموقف المؤسسي للتحرير.
            </p>
          ) : null}

          {type === "story" && typeData?.privacy_names_changed ? (
            <p className="rounded-[var(--radius-control)] border border-border-hairline bg-surface-subtle px-3.5 py-2.5 text-[length:var(--text-caption)] text-ink-secondary">
              تنويه خصوصية: غُيّرت بعض الأسماء أو التفاصيل المعرّفة حمايةً لخصوصية أصحاب الشهادات.
            </p>
          ) : null}

          <div className="text-start">
            {renderBlockNodes(doc.content, "preview")}
          </div>

          {validSources.length > 0 ? (
            <section
              aria-label="صندوق المصادر"
              className="space-y-3 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5"
            >
              <div className="flex items-center gap-2 text-[length:var(--text-meta)] font-semibold text-ink-primary">
                <BookOpen size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>المصادر والمراجع</span>
              </div>

              <ul className="space-y-2.5 text-[length:var(--text-meta)]">
                {validSources.map((src, idx) => (
                  <li key={src.id ?? `src-${idx}`} className="space-y-0.5">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-[length:var(--text-caption)] font-medium text-ink-muted">
                        [{SOURCE_KIND_LABELS[src.kind]}]
                      </span>
                      {src.url ? (
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className="inline-flex items-center gap-1 font-medium text-accent-primary underline underline-offset-4"
                        >
                          <span>{src.title}</span>
                          <ExternalLink size={12} strokeWidth={1.5} aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="font-medium text-ink-primary">
                          {src.title}
                        </span>
                      )}
                    </div>
                    {src.publisher || src.note ? (
                      <p className="text-[length:var(--text-caption)] text-ink-secondary">
                        {src.publisher}
                        {src.publisher && src.note ? " — " : ""}
                        {src.note}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
