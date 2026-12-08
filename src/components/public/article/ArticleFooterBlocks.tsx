import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ExternalLink,
  FolderKanban,
  History,
} from "lucide-react";
import { PublicArticleCard } from "@/components/public/PublicArticleCard";
import { SOURCE_KIND_LABELS } from "@/lib/editorial/types";
import {
  formatArabicDate,
  formatEditorialNumber,
  type NumeralStyle,
} from "@/lib/format/arabic";
import { sanitizeExternalHref } from "@/lib/public/article-helpers";
import type { ArticleFooterData, ReadingArticle } from "@/lib/public/article-queries";

/**
 * End-of-article transparency, sources, dossier navigation, author bio,
 * calm related list, and mindful closing cue.
 */
export function ArticleFooterBlocks({
  article,
  numeralStyle,
}: {
  article: ArticleFooterData & Pick<ReadingArticle, "authors">;
  numeralStyle: NumeralStyle;
}) {
  const validSources = article.sources.filter(
    (s) => s.title.trim().length > 0
  );

  return (
    <div
      className="mx-auto w-full space-y-8 border-t border-border-hairline pt-8"
      style={{ maxWidth: "var(--measure-article-max)" }}
    >
      {/* 1. Transparent Public Corrections Log */}
      {article.publicCorrections.length > 0 ? (
        <section
          aria-label="سجل التصحيحات والتحديثات"
          className="space-y-3 rounded-[var(--radius-callout)] border border-border-control bg-surface-subtle p-5"
        >
          <div className="flex items-center gap-2 text-[length:var(--text-meta)] font-semibold text-accent-primary">
            <History size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>سجل التصحيحات والتحديثات</span>
          </div>

          <ul className="space-y-2.5 text-[length:var(--text-meta)]">
            {article.publicCorrections.map((corr) => (
              <li
                key={corr.id}
                className="space-y-1 border-b border-border-hairline pb-2.5 last:border-b-0 last:pb-0"
              >
                <p className="text-[length:var(--text-caption)] text-ink-muted">
                  {formatArabicDate(corr.createdAt, numeralStyle)} · نسخة{" "}
                  {formatEditorialNumber(corr.version, numeralStyle)}
                </p>
                <p className="text-ink-primary">{corr.changeSummary}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* 2. Verified Sources Dossier */}
      {validSources.length > 0 ? (
        <section
          aria-label="المصادر والمراجع"
          className="space-y-3 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5"
        >
          <div className="flex items-center gap-2 text-[length:var(--text-meta)] font-semibold text-ink-primary">
            <BookOpen size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>المصادر والمراجع ({formatEditorialNumber(validSources.length, numeralStyle)})</span>
          </div>

          <ol className="space-y-3 text-[length:var(--text-meta)]">
            {validSources.map((src, idx) => {
              const safeUrl = sanitizeExternalHref(src.url);
              const pubDate = formatArabicDate(src.publishedDate, numeralStyle);
              return (
                <li key={src.id} className="space-y-0.5">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-[length:var(--text-caption)] font-semibold text-ink-muted">
                      {formatEditorialNumber(idx + 1, numeralStyle)}.
                    </span>
                    <span className="text-[length:var(--text-caption)] font-medium text-ink-muted">
                      [{SOURCE_KIND_LABELS[src.kind]}]
                    </span>
                    {safeUrl ? (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="inline-flex items-center gap-1 font-medium text-accent-primary underline underline-offset-4 hover:text-accent-primary-hover"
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
                  {src.publisher || pubDate || src.note ? (
                    <p className="ps-5 text-[length:var(--text-caption)] text-ink-secondary">
                      {[src.publisher, pubDate, src.note]
                        .filter(Boolean)
                        .join(" — ")}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}

      {/* 3. Special Collection Context (Prev / Next) */}
      {article.collectionContext ? (
        <section
          aria-label="سياق الملف الخاص"
          className="space-y-4 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[length:var(--text-caption)] font-semibold text-accent-primary">
              <FolderKanban size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>
                ضمن ملف خاص · المادة{" "}
                {formatEditorialNumber(
                  article.collectionContext.position,
                  numeralStyle
                )}{" "}
                من{" "}
                {formatEditorialNumber(
                  article.collectionContext.totalItems,
                  numeralStyle
                )}
              </span>
            </div>
            <Link
              href={`/collections/${encodeURIComponent(article.collectionContext.slug)}`}
              className="text-[length:var(--text-caption)] font-medium text-accent-primary hover:underline"
            >
              {article.collectionContext.title}
            </Link>
          </div>

          {article.collectionContext.prevArticle ||
          article.collectionContext.nextArticle ? (
            <div className="grid grid-cols-1 gap-3 border-t border-border-hairline pt-3 sm:grid-cols-2">
              <div>
                {article.collectionContext.prevArticle ? (
                  <Link
                    href={`/articles/${encodeURIComponent(
                      article.collectionContext.prevArticle.slug
                    )}`}
                    className="group inline-flex flex-col gap-1 text-start"
                  >
                    <span className="inline-flex items-center gap-1 text-[length:var(--text-caption)] text-ink-muted">
                      <ArrowRight size={13} strokeWidth={1.5} aria-hidden="true" />
                      <span>المادة السابقة في الملف</span>
                    </span>
                    <span className="text-[length:var(--text-meta)] font-medium text-ink-primary transition-colors duration-[var(--motion-fast)] group-hover:text-accent-primary">
                      {article.collectionContext.prevArticle.title}
                    </span>
                  </Link>
                ) : null}
              </div>

              <div className="sm:text-end">
                {article.collectionContext.nextArticle ? (
                  <Link
                    href={`/articles/${encodeURIComponent(
                      article.collectionContext.nextArticle.slug
                    )}`}
                    className="group inline-flex flex-col gap-1 sm:items-end"
                  >
                    <span className="inline-flex items-center gap-1 text-[length:var(--text-caption)] text-ink-muted">
                      <span>المادة التالية في الملف</span>
                      <ArrowLeft size={13} strokeWidth={1.5} aria-hidden="true" />
                    </span>
                    <span className="text-[length:var(--text-meta)] font-medium text-ink-primary transition-colors duration-[var(--motion-fast)] group-hover:text-accent-primary">
                      {article.collectionContext.nextArticle.title}
                    </span>
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* 4. Optional Topics & Tags */}
      {article.angles.length > 0 || article.tags.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          {article.angles.map((angle) => (
            <Link
              key={angle.id}
              href={`/topics/${encodeURIComponent(angle.slug)}`}
              className="inline-flex min-h-[36px] items-center rounded-[var(--radius-control)] border border-border-control bg-surface-elevated px-3 text-[length:var(--text-caption)] font-medium text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:border-accent-primary hover:text-accent-primary"
            >
              {angle.name}
            </Link>
          ))}
          {article.tags.map((tag) => (
            <Link
              key={tag.id}
              href={`/search?q=${encodeURIComponent(tag.name)}`}
              className="inline-flex min-h-[36px] items-center rounded-[var(--radius-badge)] bg-surface-subtle px-2.5 text-[length:var(--text-caption)] text-ink-muted transition-colors duration-[var(--motion-fast)] hover:text-ink-primary"
            >
              #{tag.name}
            </Link>
          ))}
        </div>
      ) : null}

      {/* 5. Author Bio Card(s) */}
      {article.authors.length > 0 ? (
        <section aria-label="عن الكاتب" className="space-y-4">
          {article.authors.map((author) => (
            <div
              key={author.id}
              className="flex flex-col items-start gap-4 border-t border-border-hairline pt-5 sm:flex-row sm:items-center"
            >
              {author.avatarUrl ? (
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle">
                  <Image
                    src={author.avatarUrl}
                    alt={author.fullName}
                    fill
                    sizes="56px"
                    loading="lazy"
                    className="object-cover"
                  />
                </div>
              ) : (
                <div
                  aria-hidden="true"
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle font-article text-[length:var(--text-h2)] font-bold text-ink-secondary"
                >
                  {author.fullName.slice(0, 1)}
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-1">
                <Link
                  href={`/authors/${encodeURIComponent(author.slug)}`}
                  className="text-[length:var(--text-ui)] font-semibold text-ink-primary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                >
                  <bdi>{author.fullName}</bdi>
                </Link>
                {author.bio ? (
                  <p className="text-[length:var(--text-meta)] leading-[var(--leading-meta)] text-ink-secondary">
                    {author.bio}
                  </p>
                ) : null}
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {/* 6. Related Reading (Quiet List, Zero Boxed Grid) */}
      {article.relatedArticles.length > 0 ? (
        <section
          aria-label="قراءات متصلة"
          className="space-y-3 border-t border-border-hairline pt-7"
        >
          <h2 className="text-[length:var(--text-h3)] font-semibold text-ink-primary">
            قراءات متصلة من الأرشيف
          </h2>
          <div>
            {article.relatedArticles.map((rel) => (
              <PublicArticleCard
                key={rel.id}
                article={rel}
                layout="list"
                numeralStyle={numeralStyle}
              />
            ))}
          </div>
        </section>
      ) : null}

      {/* 7. Mindful End-of-Article Seal */}
      <aside
        aria-label="نهاية القراءة"
        className="rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle px-5 py-4 text-center"
      >
        <p className="text-[length:var(--text-meta)] font-medium text-ink-secondary">
          انتهت القراءة — يمكنك التوقف هنا وأخذ استراحة حقيقية، أو متابعة مادة واحدة مرتبطة.
        </p>
      </aside>
    </div>
  );
}
