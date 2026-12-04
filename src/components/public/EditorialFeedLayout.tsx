import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Calendar, Clock } from "lucide-react";
import { BookmarkButton } from "@/components/public/BookmarkButton";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import {
  formatArabicDate,
  formatEditorialNumber,
  formatReadingTime,
  type NumeralStyle,
} from "@/lib/format/arabic";
import type { PublicArticleSummary } from "@/lib/public/queries";

export interface EditorialFeedLayoutProps {
  railTitle: string;
  railItems: PublicArticleSummary[];
  feedArticles: PublicArticleSummary[];
  numeralStyle: NumeralStyle;
  /** Highlight first feed item as Lead showcase (use on `/` and page 1 unfiltered section views) */
  emphasizeLead?: boolean;
  /** Show section type badge inside compact right-rail rows (recommended on `/`, false on single-section pages) */
  showRailTypeBadge?: boolean;
  headerSlot?: ReactNode;
  emptySlot?: ReactNode;
  footerSlot?: ReactNode;
}

function formatPreviewWithEllipsis(text: string): string {
  const clean = text.trim().replace(/[.…]+$/g, "");
  if (!clean) return "اقرأ التفاصيل الكاملة…";
  return `${clean}...`;
}

function isOptimizedImageSrc(src: string): boolean {
  return (
    src.startsWith("/") ||
    src.includes(".supabase.co/") ||
    src.includes("i.ytimg.com/")
  );
}

function RailThumbnail({ item }: { item: PublicArticleSummary }) {
  if (!item.coverImageUrl) {
    return (
      <div
        aria-hidden="true"
        className="flex h-[56px] w-[76px] shrink-0 items-center justify-center rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle font-article text-[length:var(--text-h3)] font-bold text-ink-muted"
      >
        ر
      </div>
    );
  }

  return (
    <div className="relative h-[56px] w-[76px] shrink-0 overflow-hidden rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle">
      <Image
        src={item.coverImageUrl}
        alt={item.coverAltText || item.title}
        fill
        sizes="76px"
        loading="lazy"
        decoding="async"
        unoptimized={!isOptimizedImageSrc(item.coverImageUrl)}
        className="object-cover"
        style={{
          objectPosition: `${Math.round(item.coverFocalX * 100)}% ${Math.round(
            item.coverFocalY * 100
          )}%`,
        }}
      />
    </div>
  );
}

function FeedArticleMeta({
  article,
  numeralStyle,
}: {
  article: PublicArticleSummary;
  numeralStyle: NumeralStyle;
}) {
  const dateLabel = formatArabicDate(article.publishedAt, numeralStyle);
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
          href={`/authors/${encodeURIComponent(article.author.slug)}`}
          className="font-semibold text-ink-primary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
        >
          <bdi>{article.author.fullName}</bdi>
        </Link>
      ) : (
        <span className="font-semibold text-ink-primary">هيئة تحرير روابط</span>
      )}

      {dateLabel ? (
        <time
          dateTime={article.publishedAt ?? undefined}
          className="inline-flex items-center gap-1.5 text-ink-muted"
        >
          <Calendar size={14} strokeWidth={1.5} aria-hidden="true" />
          <span>{dateLabel}</span>
        </time>
      ) : null}

      <span className="inline-flex items-center gap-1.5 text-ink-muted">
        <Clock size={14} strokeWidth={1.5} aria-hidden="true" />
        <span>{readingLabel}</span>
      </span>
    </div>
  );
}

function FeedHeaderSignals({ article }: { article: PublicArticleSummary }) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <Badge variant="contentType" articleType={article.type} />
      {article.kicker ? (
        <span className="text-[length:var(--text-caption)] font-semibold text-accent-primary">
          {article.kicker}
        </span>
      ) : null}
      {article.primaryTopic ? (
        <Link
          href={`/topics/${encodeURIComponent(article.primaryTopic.slug)}`}
          className="text-[length:var(--text-caption)] text-ink-muted transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
        >
          {article.primaryTopic.name}
        </Link>
      ) : null}
    </div>
  );
}

/**
 * Unified Edge-Aligned 2-Column RTL Newsroom Layout (used across `/` and `/sections/[section]`):
 * - Desktop (`lg+`) Right Sticky Rail (flush edge): compact scannable index with thumbnail + title + 2-line `...` excerpt
 * - Main Left Column: multi-article scrollable editorial feed of rich journalistic previews + footer band
 */
export function EditorialFeedLayout({
  railTitle,
  railItems,
  feedArticles,
  numeralStyle,
  emphasizeLead = true,
  showRailTypeBadge = true,
  headerSlot,
  emptySlot,
  footerSlot,
}: EditorialFeedLayoutProps) {
  const showAsideRail = railItems.length > 0;

  return (
    <div
      className="mx-auto w-full px-4 py-6 lg:py-8"
      style={{ maxWidth: "var(--container-wide)" }}
    >
      <div
        className={cn(
          showAsideRail
            ? "lg:grid lg:grid-cols-[330px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)] lg:items-start lg:gap-8"
            : "space-y-8"
        )}
      >
        {/* Right Column (start in RTL): Sticky Scannable Quick Index */}
        {showAsideRail ? (
          <aside
            aria-label={railTitle}
            data-editorial-rail
            className="hidden lg:block lg:sticky lg:top-[calc(var(--nav-height)+16px)] lg:max-h-[calc(100dvh-var(--nav-height)-32px)] lg:overflow-y-auto lg:border-e lg:border-border-hairline lg:pe-6"
          >
            <div className="mb-2 flex items-center justify-between border-b-2 border-[var(--border-strong)] pb-2.5">
              <h2 className="text-[length:var(--text-ui)] font-bold text-ink-primary">
                {railTitle}
              </h2>
              <span className="text-[length:var(--text-caption)] font-medium text-ink-muted">
                {formatEditorialNumber(railItems.length, numeralStyle)} مواد
              </span>
            </div>

            <ul className="divide-y divide-border-hairline">
              {railItems.map((item) => {
                const dateLabel = formatArabicDate(item.publishedAt, numeralStyle);
                const preview = formatPreviewWithEllipsis(
                  item.excerpt || item.subtitle
                );
                return (
                  <li key={item.id} className="py-3.5">
                    <Link
                      href={`/articles/${encodeURIComponent(item.slug)}`}
                      data-rail-slug={item.slug}
                      className="group flex items-start gap-3 text-start transition-colors duration-[var(--motion-fast)]"
                    >
                      <RailThumbnail item={item} />

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {showRailTypeBadge ? (
                            <Badge variant="contentType" articleType={item.type} />
                          ) : item.primaryTopic ? (
                            <span className="text-[length:var(--text-caption)] font-medium text-accent-primary">
                              {item.primaryTopic.name}
                            </span>
                          ) : null}
                          {dateLabel ? (
                            <span className="text-[length:var(--text-caption)] text-ink-muted">
                              {dateLabel}
                            </span>
                          ) : null}
                        </div>

                        <h3 className="font-article text-[length:var(--text-ui)] font-bold leading-snug text-ink-primary transition-colors duration-[var(--motion-fast)] group-hover:text-accent-primary">
                          {item.title}
                        </h3>

                        <p className="line-clamp-2 text-[length:var(--text-caption)] leading-[var(--leading-meta)] text-ink-secondary">
                          {preview}
                        </p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </aside>
        ) : null}

        {/* Left Column (end in RTL): Page Header + Multi-Article Scrollable Feed + Footer Band */}
        <div className="min-w-0 space-y-8 lg:mx-auto lg:w-full lg:max-w-(--container-editorial-feed) lg:space-y-10">
          {headerSlot}

          {feedArticles.length === 0 ? (
            emptySlot
          ) : (
            <div
              data-editorial-feed
              className="divide-y divide-border-hairline lg:border-t-2 lg:border-[var(--border-strong)]"
            >
              {feedArticles.map((article, idx) => {
                const articleHref = `/articles/${encodeURIComponent(article.slug)}`;
                const isLead = idx === 0 && emphasizeLead;
                const hasSubtitle =
                  article.subtitle.trim().length > 0 &&
                  article.subtitle.trim() !== article.excerpt.trim();

                if (isLead) {
                  return (
                    <article
                      key={article.id}
                      data-feed-card="lead"
                      className="space-y-5 pb-[var(--space-6)] md:pb-7 lg:pt-7"
                    >
                      <FeedHeaderSignals article={article} />

                      <header className="space-y-3">
                        <h2 className="font-article text-[length:var(--text-display)] font-bold leading-[var(--leading-display)] text-ink-primary">
                          <Link
                            href={articleHref}
                            className="transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                          >
                            {article.title}
                          </Link>
                        </h2>

                        {hasSubtitle ? (
                          <p className="max-w-4xl text-[length:var(--text-h3)] leading-[var(--leading-ui)] text-ink-secondary">
                            {article.subtitle}
                          </p>
                        ) : null}
                      </header>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <FeedArticleMeta
                          article={article}
                          numeralStyle={numeralStyle}
                        />
                        <BookmarkButton
                          slug={article.slug}
                          title={article.title}
                          type={article.type}
                          kicker={article.kicker}
                          readingTimeMin={article.readingTimeMin}
                          showLabel
                        />
                      </div>

                      {article.coverImageUrl ? (
                        <Link
                          href={articleHref}
                          tabIndex={-1}
                          aria-hidden="true"
                          className="relative block aspect-video w-full overflow-hidden rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle lg:aspect-2/1"
                        >
                          <Image
                            src={article.coverImageUrl}
                            alt={article.coverAltText || article.title}
                            fill
                            priority
                            loading="eager"
                            sizes="(min-width: 1024px) min(760px, calc(100vw - 394px)), calc(100vw - 32px)"
                            unoptimized={!isOptimizedImageSrc(article.coverImageUrl)}
                            className="object-cover"
                            style={{
                              objectPosition: `${Math.round(
                                article.coverFocalX * 100
                              )}% ${Math.round(article.coverFocalY * 100)}%`,
                            }}
                          />
                        </Link>
                      ) : null}

                      {article.excerpt ? (
                        <p className="max-w-4xl text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
                          {article.excerpt}
                        </p>
                      ) : null}

                      <div>
                        <Link
                          href={articleHref}
                          className="inline-flex min-h-[44px] items-center gap-1.5 text-[length:var(--text-meta)] font-semibold text-accent-primary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary-hover"
                        >
                          <span>اقرأ الموضوع كاملاً</span>
                          <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  );
                }

                const hasCover = Boolean(article.coverImageUrl);

                return (
                  <article
                    key={article.id}
                    data-feed-card="story"
                    className="py-6 md:py-7"
                  >
                    <div
                      className={cn(
                        "grid grid-cols-1 items-start gap-5",
                        hasCover && "md:grid-cols-12 md:gap-6"
                      )}
                    >
                      {hasCover && article.coverImageUrl ? (
                        <div className="md:col-span-5 xl:col-span-4">
                          <Link
                            href={articleHref}
                            tabIndex={-1}
                            aria-hidden="true"
                            className="relative block aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle"
                          >
                            <Image
                              src={article.coverImageUrl}
                              alt={article.coverAltText || article.title}
                              fill
                              sizes="(max-width: 768px) 100vw, 380px"
                              loading="lazy"
                              decoding="async"
                              unoptimized={!isOptimizedImageSrc(article.coverImageUrl)}
                              className="object-cover"
                              style={{
                                objectPosition: `${Math.round(
                                  article.coverFocalX * 100
                                )}% ${Math.round(article.coverFocalY * 100)}%`,
                              }}
                            />
                          </Link>
                        </div>
                      ) : null}

                      <div
                        className={cn(
                          "min-w-0 space-y-3 text-start",
                          hasCover ? "md:col-span-7 xl:col-span-8" : "max-w-4xl"
                        )}
                      >
                        <FeedHeaderSignals article={article} />

                        <h3 className="font-article text-[length:var(--text-h2)] font-bold leading-[var(--leading-h2)] text-ink-primary">
                          <Link
                            href={articleHref}
                            className="transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                          >
                            {article.title}
                          </Link>
                        </h3>

                        {hasSubtitle ? (
                          <p className="text-[length:var(--text-meta)] font-medium leading-[var(--leading-ui)] text-ink-secondary">
                            {article.subtitle}
                          </p>
                        ) : null}

                        {article.excerpt ? (
                          <p className="line-clamp-3 text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
                            {article.excerpt}
                          </p>
                        ) : null}

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <FeedArticleMeta
                            article={article}
                            numeralStyle={numeralStyle}
                          />

                          <div className="flex items-center gap-3">
                            <BookmarkButton
                              slug={article.slug}
                              title={article.title}
                              type={article.type}
                              kicker={article.kicker}
                              readingTimeMin={article.readingTimeMin}
                            />
                            <Link
                              href={articleHref}
                              className="inline-flex min-h-[36px] items-center gap-1 text-[length:var(--text-meta)] font-semibold text-accent-primary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary-hover"
                            >
                              <span>تابع القراءة</span>
                              <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {footerSlot}
        </div>
      </div>
    </div>
  );
}
