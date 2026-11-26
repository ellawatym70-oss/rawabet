"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import { BookOpen, ExternalLink } from "lucide-react";
import { ArticleMeta } from "@/components/ui/ArticleMeta";
import { Badge, type EditorialArticleType } from "@/components/ui/Badge";
import { SectionDivider } from "@/components/ui/SectionDivider";
import { YouTubeFacade } from "@/components/ui/YouTubeFacade";
import type { TipTapNodeLike } from "@/lib/editorial/helpers";
import {
  getMediaPublicUrl,
  SOURCE_KIND_LABELS,
  type ArticleSourceInput,
  type MediaAssetRow,
} from "@/lib/editorial/types";

interface PreviewRendererProps {
  title: string;
  subtitle: string;
  type: EditorialArticleType;
  authorName: string;
  readingTimeMin: number;
  coverMedia: MediaAssetRow | null;
  contentJson: Record<string, unknown>;
  sources: ArticleSourceInput[];
  axisNames: string[];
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
    if (child.type === "text" && typeof child.text === "string") {
      const marks = (child as { marks?: Array<{ type: string; attrs?: Record<string, unknown> }> }).marks;
      return <span key={key}>{renderMarks(child.text, marks, key)}</span>;
    }
    return null;
  });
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
      case "image": {
        const src = String(attrs.src ?? "");
        const alt = String(attrs.alt ?? "");
        const caption = String(attrs.caption ?? "");
        const credit = String(attrs.credit ?? "");
        const focalX = typeof attrs.focalX === "number" ? attrs.focalX : 0.5;
        const focalY = typeof attrs.focalY === "number" ? attrs.focalY : 0.5;
        if (!src) return null;
        return (
          <figure key={key} className="my-6 space-y-2">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-media)] bg-surface-subtle">
              <Image
                src={src}
                alt={alt || "صورة"}
                fill
                sizes="680px"
                className="object-cover"
                style={{
                  objectPosition: `${Math.round(focalX * 100)}% ${Math.round(focalY * 100)}%`,
                }}
              />
            </div>
            {caption || credit ? (
              <figcaption className="flex flex-wrap justify-between gap-2 text-[length:var(--text-caption)] text-ink-secondary">
                <span>{caption}</span>
                {credit ? <span className="text-ink-muted">{credit}</span> : null}
              </figcaption>
            ) : null}
          </figure>
        );
      }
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
                المصدر: {sourceUrl ? (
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
  title,
  subtitle,
  type,
  authorName,
  readingTimeMin,
  coverMedia,
  contentJson,
  sources,
  axisNames,
  viewportWidthClass,
}: PreviewRendererProps) {
  const doc = contentJson as TipTapNodeLike;
  const validSources = sources.filter((s) => s.title.trim().length > 0);

  return (
    <div className="rounded-[var(--radius-container)] border border-border-hairline bg-surface-canvas p-4 md:p-6">
      <div
        className={`mx-auto w-full rounded-[var(--radius-callout)] border border-border-hairline bg-surface-canvas p-4 md:p-6 ${viewportWidthClass}`}
      >
        <div className="mx-auto max-w-[var(--measure-article-max)] space-y-6">
          <header className="space-y-4">
            {axisNames.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {axisNames.map((name) => (
                  <Badge key={name} variant="axis">
                    {name}
                  </Badge>
                ))}
              </div>
            ) : null}

            <h1 className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary">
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
                    <span className="text-ink-muted">{coverMedia.credit}</span>
                  ) : null}
                </figcaption>
              ) : null}
            </figure>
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
