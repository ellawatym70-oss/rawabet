import Image from "next/image";
import Link from "next/link";
import { Clock } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import {
  formatArabicDate,
  formatReadingTime,
  type NumeralStyle,
} from "@/lib/format/arabic";
import type { PublicArticleSummary } from "@/lib/public/queries";
import { BookmarkButton } from "./BookmarkButton";

export type PublicArticleCardLayout = "lead" | "medium" | "list";

export interface PublicArticleCardProps {
  article: PublicArticleSummary;
  layout: PublicArticleCardLayout;
  numeralStyle?: NumeralStyle;
  className?: string;
}

function ArticleCoverFigure({
  article,
  aspectClass,
  priority,
  sizes,
}: {
  article: PublicArticleSummary;
  aspectClass: string;
  priority: boolean;
  sizes: string;
}) {
  if (!article.coverImageUrl) return null;

  const isOptimizedHost =
    article.coverImageUrl.startsWith("/") ||
    article.coverImageUrl.includes(".supabase.co/") ||
    article.coverImageUrl.includes("i.ytimg.com/");

  return (
    <a
      href={`/articles/${encodeURIComponent(article.slug)}`}
      tabIndex={-1}
      aria-hidden="true"
      className={cn(
        "relative block overflow-hidden rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle",
        aspectClass
      )}
    >
      <Image
        src={article.coverImageUrl}
        alt={article.coverAltText || article.title}
        fill
        sizes={sizes}
        priority={priority}
        loading={priority ? undefined : "lazy"}
        decoding="async"
        unoptimized={!isOptimizedHost}
        className="object-cover"
        style={{
          objectPosition: `${article.coverFocalX * 100}% ${article.coverFocalY * 100}%`,
        }}
      />
    </a>
  );
}

function CalmArticleByline({
  article,
  numeralStyle,
}: {
  article: PublicArticleSummary;
  numeralStyle: NumeralStyle;
}) {
  const formattedDate = formatArabicDate(article.publishedAt, numeralStyle);
  const readingLabel = formatReadingTime(article.readingTimeMin, numeralStyle);

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[length:var(--text-meta)] leading-[var(--leading-meta)] text-ink-secondary",
        numeralStyle === "western" && "[font-variant-numeric:tabular-nums]"
      )}
    >
      {article.author ? (
        <Link
          href={`/authors/${article.author.slug}`}
          className="font-medium text-ink-primary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
        >
          <bdi>{article.author.fullName}</bdi>
        </Link>
      ) : (
        <span className="font-medium text-ink-primary">هيئة تحرير روابط</span>
      )}

      {formattedDate ? (
        <time
          dateTime={article.publishedAt ?? undefined}
          className="text-ink-muted"
        >
          {formattedDate}
        </time>
      ) : null}

      <span className="inline-flex items-center gap-1.5 text-ink-muted">
        <Clock size={14} strokeWidth={1.5} aria-hidden="true" />
        <span>{readingLabel}</span>
      </span>
    </div>
  );
}

function CardHeaderSignals({ article }: { article: PublicArticleSummary }) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <Badge variant="contentType" articleType={article.type} />
      {article.kicker ? (
        <span className="text-[length:var(--text-caption)] font-medium text-ink-secondary">
          {article.kicker}
        </span>
      ) : null}
      {article.primaryTopic ? (
        <Link
          href={`/topics/${article.primaryTopic.slug}`}
          className="text-[length:var(--text-caption)] text-ink-muted transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
        >
          {article.primaryTopic.name}
        </Link>
      ) : null}
    </div>
  );
}

/**
 * Unslop Read-Mode editorial article component with 3 clear hierarchy patterns:
 * - lead: authoritative frontpage anchor (adapts gracefully with or without cover photo)
 * - medium: balanced scannable story with optional thumbnail and 2-line excerpt
 * - list: crisp hairline-separated headline + metadata row for streams & archives
 */
export function PublicArticleCard({
  article,
  layout,
  numeralStyle = "arabic_indic",
  className,
}: PublicArticleCardProps) {
  const articleHref = `/articles/${encodeURIComponent(article.slug)}`;

  if (layout === "lead") {
    const hasCover = Boolean(article.coverImageUrl);

    return (
      <article
        className={cn(
          "border-b border-border-hairline pb-8",
          hasCover
            ? "grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8"
            : "space-y-4 py-2",
          className
        )}
      >
        {hasCover ? (
          <div className="lg:col-span-7">
            <ArticleCoverFigure
              article={article}
              aspectClass="aspect-[16/10] w-full"
              priority
              sizes="(max-width: 1024px) 100vw, 720px"
            />
          </div>
        ) : null}

        <div
          className={cn(
            "flex flex-col gap-4 text-start",
            hasCover ? "lg:col-span-5" : "max-w-3xl"
          )}
        >
          <CardHeaderSignals article={article} />

          <h2 className="font-article text-[length:var(--text-display)] font-bold leading-[var(--leading-display)] text-ink-primary">
            <a
              href={articleHref}
              className="rounded-[var(--radius-control)] transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:text-accent-primary"
            >
              {article.title}
            </a>
          </h2>

          {article.excerpt ? (
            <p className="line-clamp-3 text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
              {article.excerpt}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <CalmArticleByline article={article} numeralStyle={numeralStyle} />
            <BookmarkButton
              slug={article.slug}
              title={article.title}
              type={article.type}
              kicker={article.kicker}
              readingTimeMin={article.readingTimeMin}
            />
          </div>
        </div>
      </article>
    );
  }

  if (layout === "medium") {
    const hasCover = Boolean(article.coverImageUrl);

    return (
      <article
        className={cn(
          "flex flex-col items-start gap-4 border-b border-border-hairline py-6 sm:flex-row",
          className
        )}
      >
        {hasCover ? (
          <div className="w-full shrink-0 sm:w-44 md:w-48">
            <ArticleCoverFigure
              article={article}
              aspectClass="aspect-[4/3] w-full"
              priority={false}
              sizes="(max-width: 640px) 100vw, 192px"
            />
          </div>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col gap-2.5 text-start">
          <CardHeaderSignals article={article} />

          <h3 className="font-article text-[length:var(--text-h2)] font-bold leading-[var(--leading-h2)] text-ink-primary">
            <a
              href={articleHref}
              className="rounded-[var(--radius-control)] transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:text-accent-primary"
            >
              {article.title}
            </a>
          </h3>

          {article.excerpt ? (
            <p className="line-clamp-2 text-[length:var(--text-meta)] leading-[var(--leading-ui)] text-ink-secondary">
              {article.excerpt}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <CalmArticleByline article={article} numeralStyle={numeralStyle} />
            <BookmarkButton
              slug={article.slug}
              title={article.title}
              type={article.type}
              kicker={article.kicker}
              readingTimeMin={article.readingTimeMin}
            />
          </div>
        </div>
      </article>
    );
  }

  // list layout
  return (
    <article
      className={cn(
        "flex items-start justify-between gap-4 border-b border-border-hairline py-5 text-start",
        className
      )}
    >
      <div className="min-w-0 flex-1 space-y-2">
        <CardHeaderSignals article={article} />

        <h3 className="text-[length:var(--text-h3)] font-semibold leading-[var(--leading-h3)] text-ink-primary">
          <a
            href={articleHref}
            className="rounded-[var(--radius-control)] transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:text-accent-primary"
          >
            {article.title}
          </a>
        </h3>

        {article.excerpt ? (
          <p className="line-clamp-2 text-[length:var(--text-meta)] leading-[var(--leading-meta)] text-ink-secondary">
            {article.excerpt}
          </p>
        ) : null}

        <CalmArticleByline article={article} numeralStyle={numeralStyle} />
      </div>

      <BookmarkButton
        slug={article.slug}
        title={article.title}
        type={article.type}
        kicker={article.kicker}
        readingTimeMin={article.readingTimeMin}
        className="shrink-0"
      />
    </article>
  );
}
