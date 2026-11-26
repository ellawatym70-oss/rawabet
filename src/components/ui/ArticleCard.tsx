import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { ArticleMeta } from "./ArticleMeta";
import {
  ARTICLE_TYPE_META,
  Badge,
  type EditorialArticleType,
} from "./Badge";

export type ArticleCardLayout = "lead" | "medium" | "list";

export interface ArticleCardProps {
  layout: ArticleCardLayout;
  articleType: EditorialArticleType;
  title: string;
  excerpt?: string;
  axisName?: string;
  authorName: string;
  publishedAt?: string | Date;
  readingTimeMin?: number;
  href?: string;
  imageUrl?: string;
  imageAlt?: string;
  specimenLabel?: string;
  className?: string;
}

function EditorialMediaSlot({
  articleType,
  title,
  imageUrl,
  imageAlt,
  aspectClass,
}: {
  articleType: EditorialArticleType;
  title: string;
  imageUrl?: string;
  imageAlt?: string;
  aspectClass: string;
}) {
  const { label, Icon } = ARTICLE_TYPE_META[articleType];

  if (imageUrl) {
    const isOptimizedHost =
      imageUrl.startsWith("/") ||
      imageUrl.includes(".supabase.co/") ||
      imageUrl.includes("i.ytimg.com/");

    return (
      <div
        className={cn(
          "relative overflow-hidden rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle",
          aspectClass
        )}
      >
        <Image
          src={imageUrl}
          alt={imageAlt || title}
          fill
          sizes="(max-width: 768px) 100vw, 720px"
          unoptimized={!isOptimizedHost}
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle p-6 text-center",
        aspectClass
      )}
    >
      <Icon
        size={24}
        strokeWidth={1.5}
        className="text-ink-muted"
        aria-hidden="true"
      />
      <span className="text-[length:var(--text-caption)] font-medium text-ink-muted">
        {`إطار صورة ${label}`}
      </span>
    </div>
  );
}

export function ArticleCard({
  layout,
  articleType,
  title,
  excerpt,
  axisName,
  authorName,
  publishedAt,
  readingTimeMin,
  href,
  imageUrl,
  imageAlt,
  specimenLabel,
  className,
}: ArticleCardProps) {
  const titleElement = href ? (
    <Link
      href={href}
      className="inline-block rounded-[var(--radius-control)] text-ink-primary transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:text-accent-primary"
    >
      {title}
    </Link>
  ) : (
    <span>{title}</span>
  );

  if (layout === "lead") {
    return (
      <article
        className={cn(
          "grid grid-cols-1 items-center gap-6 border-b border-border-hairline pb-8 lg:grid-cols-12 lg:gap-8",
          className
        )}
      >
        <div className="lg:col-span-7">
          <EditorialMediaSlot
            articleType={articleType}
            title={title}
            imageUrl={imageUrl}
            imageAlt={imageAlt}
            aspectClass="aspect-[16/10] w-full"
          />
        </div>

        <div className="flex flex-col gap-4 text-start lg:col-span-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="contentType" articleType={articleType} />
            {axisName ? <Badge variant="axis">{axisName}</Badge> : null}
            {specimenLabel ? (
              <span className="text-[length:var(--text-caption)] font-medium text-ink-muted">
                {specimenLabel}
              </span>
            ) : null}
          </div>

          <h3 className="font-article text-[length:var(--text-display)] font-bold leading-[var(--leading-display)] text-ink-primary">
            {titleElement}
          </h3>

          {excerpt ? (
            <p className="line-clamp-2 text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
              {excerpt}
            </p>
          ) : null}

          <ArticleMeta
            authorName={authorName}
            publishedAt={publishedAt}
            readingTimeMin={readingTimeMin}
            showTypeBadge={false}
          />
        </div>
      </article>
    );
  }

  if (layout === "medium") {
    return (
      <article
        className={cn(
          "flex flex-col items-start gap-4 border-b border-border-hairline py-5 sm:flex-row",
          className
        )}
      >
        <div className="w-full shrink-0 sm:w-40 md:w-44">
          <EditorialMediaSlot
            articleType={articleType}
            title={title}
            imageUrl={imageUrl}
            imageAlt={imageAlt}
            aspectClass="aspect-[4/3] w-full"
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3 text-start">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="contentType" articleType={articleType} />
            {axisName ? <Badge variant="axis">{axisName}</Badge> : null}
            {specimenLabel ? (
              <span className="text-[length:var(--text-caption)] font-medium text-ink-muted">
                {specimenLabel}
              </span>
            ) : null}
          </div>

          <h3 className="text-[length:var(--text-h3)] font-semibold leading-[var(--leading-h3)] text-ink-primary">
            {titleElement}
          </h3>

          <ArticleMeta
            authorName={authorName}
            publishedAt={publishedAt}
            readingTimeMin={readingTimeMin}
            showTypeBadge={false}
          />
        </div>
      </article>
    );
  }

  return (
    <article
      className={cn(
        "flex flex-col gap-2.5 border-b border-border-hairline py-5 text-start",
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="contentType" articleType={articleType} />
        {axisName ? <Badge variant="axis">{axisName}</Badge> : null}
        {specimenLabel ? (
          <span className="text-[length:var(--text-caption)] font-medium text-ink-muted">
            {specimenLabel}
          </span>
        ) : null}
      </div>

      <h3 className="text-[length:var(--text-h3)] font-semibold leading-[var(--leading-h3)] text-ink-primary">
        {titleElement}
      </h3>

      <ArticleMeta
        authorName={authorName}
        publishedAt={publishedAt}
        readingTimeMin={readingTimeMin}
        showTypeBadge={false}
      />
    </article>
  );
}
