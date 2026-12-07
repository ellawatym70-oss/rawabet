import Image from "next/image";
import Link from "next/link";
import {
  Calendar,
  Clock,
  Database,
  ExternalLink,
  FlaskConical,
  ListChecks,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { Badge } from "@/components/ui/Badge";
import type { ArticleSubtype, StoryFormat } from "@/lib/editorial/types";
import {
  formatArabicDate,
  formatEditorialNumber,
  formatReadingTime,
  getSectionByType,
  type NumeralStyle,
} from "@/lib/format/arabic";
import {
  ARTICLE_COVER_SIZES,
  canOptimizeArticleCover,
  sanitizeExternalHref,
  type ChapterOutlineItem,
} from "@/lib/public/article-helpers";
import type { PublicArticleDetail } from "@/lib/public/article-queries";
import { ReaderControls } from "./ReaderControls";

const ARTICLE_SUBTYPE_LABELS: Record<ArticleSubtype, string> = {
  analysis: "تحليل",
  opinion: "مقال رأي",
  study_review: "قراءة في دراسة",
  cultural_critique: "نقد ثقافي واجتماعي",
};

const STORY_FORMAT_LABELS: Record<StoryFormat, string> = {
  human_story: "قصة إنسانية",
  experiment: "تجربة معايشة",
  diary: "يوميات",
  portrait: "بورتريه شخصي",
};

function AuthorsMetaStrip({
  article,
  numeralStyle,
  emphasized = false,
}: {
  article: PublicArticleDetail;
  numeralStyle: NumeralStyle;
  emphasized?: boolean;
}) {
  const formattedDate = formatArabicDate(article.publishedAt, numeralStyle);
  const readingLabel = formatReadingTime(article.readingTimeMin, numeralStyle);
  const primaryAuthor = article.authors[0] ?? null;

  return (
    <div
      className={`flex flex-wrap items-center gap-x-5 gap-y-2 text-[length:var(--text-meta)] text-ink-secondary ${
        numeralStyle === "western" ? "[font-variant-numeric:tabular-nums]" : ""
      }`}
    >
      {emphasized && primaryAuthor?.avatarUrl ? (
        <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border border-border-hairline bg-surface-subtle">
          <Image
            src={primaryAuthor.avatarUrl}
            alt={primaryAuthor.fullName}
            fill
            sizes="40px"
            className="object-cover"
          />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-ink-muted">بقلم:</span>
        {article.authors.length > 0 ? (
          article.authors.map((author, idx) => (
            <span key={author.id} className="inline-flex items-center gap-1.5">
              <Link
                href={`/authors/${encodeURIComponent(author.slug)}`}
                className="font-semibold text-ink-primary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
              >
                <bdi>{author.fullName}</bdi>
              </Link>
              {idx < article.authors.length - 1 ? (
                <span className="text-ink-muted" aria-hidden="true">
                  ،
                </span>
              ) : null}
            </span>
          ))
        ) : (
          <span className="font-semibold text-ink-primary">هيئة تحرير روابط</span>
        )}
      </div>

      {article.factsReviewed || article.factCheckers.length > 0 ? (
        <span className="inline-flex items-center gap-1.5 font-medium text-accent-calm">
          <ShieldCheck size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>
            تدقيق الحقائق
            {article.factCheckers.length > 0
              ? `: ${article.factCheckers.map((f) => f.fullName).join("، ")}`
              : " مُعتمد"}
          </span>
        </span>
      ) : null}

      {formattedDate ? (
        <time
          dateTime={article.publishedAt ?? undefined}
          className="inline-flex items-center gap-1.5 text-ink-muted"
        >
          <Calendar size={14} strokeWidth={1.5} aria-hidden="true" />
          <span>{formattedDate}</span>
        </time>
      ) : null}

      <span className="inline-flex items-center gap-1.5 text-ink-muted">
        <Clock size={14} strokeWidth={1.5} aria-hidden="true" />
        <span>{readingLabel}</span>
      </span>
    </div>
  );
}

function CoverImageFigure({
  article,
  wide = false,
}: {
  article: PublicArticleDetail;
  wide?: boolean;
}) {
  if (!article.coverMedia) return null;
  const { url, altText, caption, credit, focalX, focalY } = article.coverMedia;
  const isOptimizedHost = canOptimizeArticleCover(url);
  const preloadedFromDocument = article.type === "data_report" && isOptimizedHost;

  return (
    <figure
      className={
        wide
          ? "mx-auto w-full max-w-[920px] space-y-2.5"
          : "mx-auto w-full max-w-[var(--measure-article-max)] space-y-2.5"
      }
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle">
        <Image
          src={url}
          alt={altText}
          fill
          preload={!preloadedFromDocument}
          loading={preloadedFromDocument ? "eager" : undefined}
          fetchPriority={preloadedFromDocument ? "high" : undefined}
          sizes={
            wide
              ? "(width < 48rem) calc(100vw - 2rem), min(920px, calc(100vw - 3rem))"
              : ARTICLE_COVER_SIZES
          }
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
            <span className="text-ink-muted">المصدر / تصوير: {credit}</span>
          ) : null}
        </figcaption>
      ) : null}
    </figure>
  );
}

function ChapterOutlineNav({
  chapters,
  numeralStyle,
}: {
  chapters: ChapterOutlineItem[];
  numeralStyle: NumeralStyle;
}) {
  if (chapters.length === 0) return null;
  return (
    <nav
      aria-label="فهرس فصول المادة"
      className="mx-auto w-full max-w-[var(--measure-article-max)] rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-4"
    >
      <p className="mb-2.5 text-[length:var(--text-caption)] font-semibold text-accent-primary">
        فصول القراءة ({formatEditorialNumber(chapters.length, numeralStyle)})
      </p>
      <ol className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {chapters.map((ch) => (
          <li key={ch.id}>
            <a
              href={`#${ch.id}`}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-[length:var(--text-meta)] text-ink-primary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
            >
              <span className="text-[length:var(--text-caption)] font-semibold text-ink-muted">
                {formatEditorialNumber(ch.index, numeralStyle)}.
              </span>
              <span>
                {ch.label ? `${ch.label}: ` : ""}
                {ch.title}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function HighlightsBox({
  title,
  highlights,
}: {
  title: string;
  highlights: string[];
}) {
  if (highlights.length === 0) return null;
  return (
    <aside
      aria-label={title}
      className="mx-auto w-full max-w-[var(--measure-article-max)] space-y-2.5 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5"
    >
      <p className="flex items-center gap-2 text-[length:var(--text-meta)] font-semibold text-ink-primary">
        <ListChecks size={16} strokeWidth={1.75} aria-hidden="true" />
        <span>{title}</span>
      </p>
      <ul className="list-disc space-y-1.5 ps-5 text-[length:var(--text-meta)] leading-[var(--leading-ui)] text-ink-secondary">
        {highlights.map((item, idx) => (
          <li key={idx}>{item}</li>
        ))}
      </ul>
    </aside>
  );
}

/**
 * Renders 6 genuinely distinct editorial headers tailored to the format (`type`)
 * and structured `type_data`, keeping a calm reading column beneath.
 */
export function ArticleTemplateHeader({
  article,
  chapters,
  numeralStyle,
  preview = false,
}: {
  article: PublicArticleDetail;
  chapters: ChapterOutlineItem[];
  numeralStyle: NumeralStyle;
  preview?: boolean;
}) {
  const section = getSectionByType(article.type);
  const td = article.typeData;
  const highlights = Array.isArray(td.highlights)
    ? td.highlights.filter((h) => typeof h === "string" && h.trim().length > 0)
    : [];

  const controlsBlock = preview ? null : (
    <div className="mx-auto w-full max-w-[var(--measure-article-max)]">
      <ReaderControls
        slug={article.slug}
        title={article.title}
        type={article.type}
        kicker={article.kicker}
        readingTimeMin={article.readingTimeMin}
      />
    </div>
  );

  // 1. INVESTIGATION (تحقيق)
  if (article.type === "investigation") {
    return (
      <header
        data-article-template="investigation"
        className="space-y-7"
      >
        <div className="mx-auto max-w-[920px] space-y-5">
          <Breadcrumbs
            items={[
              { label: section.label, href: section.href },
              { label: article.title },
            ]}
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="contentType" articleType="investigation" />
            {article.kicker ? (
              <span className="text-[length:var(--text-meta)] font-semibold text-accent-primary">
                {article.kicker}
              </span>
            ) : null}
          </div>

          <h1 className="font-article text-[length:var(--text-display)] font-bold leading-[var(--leading-display)] text-ink-primary">
            {article.title}
          </h1>

          {article.subtitle ? (
            <p className="max-w-3xl text-[length:var(--text-h3)] leading-[var(--leading-ui)] text-ink-secondary">
              {article.subtitle}
            </p>
          ) : null}

          <AuthorsMetaStrip article={article} numeralStyle={numeralStyle} />
        </div>

        {td.question || td.methodology || td.started_at || td.right_of_reply_status ? (
          <aside
            aria-label="ملف منهجية التحقيق"
            className="mx-auto w-full max-w-[920px] space-y-3 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline pb-2.5 text-[length:var(--text-caption)]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-accent-primary">
                <FlaskConical size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>إطار التحقيق الميداني</span>
              </span>
              <div className="flex flex-wrap gap-4 text-ink-muted">
                {td.started_at ? (
                  <span>
                    بدء العمل: {formatArabicDate(td.started_at, numeralStyle) || td.started_at}
                  </span>
                ) : null}
                {td.right_of_reply_status ? (
                  <span>حق الرد: {td.right_of_reply_status}</span>
                ) : null}
              </div>
            </div>
            {td.question ? (
              <p className="text-[length:var(--text-meta)] font-semibold text-ink-primary">
                سؤال التحقيق: {td.question}
              </p>
            ) : null}
            {td.methodology ? (
              <p className="text-[length:var(--text-meta)] leading-[var(--leading-ui)] text-ink-secondary">
                {td.methodology}
              </p>
            ) : null}
          </aside>
        ) : null}

        <CoverImageFigure article={article} wide />
        {controlsBlock}
        <HighlightsBox title="أبرز نتائج التحقيق" highlights={highlights} />
        <ChapterOutlineNav chapters={chapters} numeralStyle={numeralStyle} />
      </header>
    );
  }

  // 2. NEWS (خبر)
  if (article.type === "news") {
    return (
      <header
        data-article-template="news"
        className="mx-auto max-w-[var(--measure-article-max)] space-y-5"
      >
        <Breadcrumbs
          items={[
            { label: section.label, href: section.href },
            { label: article.title },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="contentType" articleType="news" />
          {article.kicker ? (
            <span className="text-[length:var(--text-meta)] font-semibold text-accent-primary">
              {article.kicker}
            </span>
          ) : null}
        </div>

        <h1 className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary">
          {article.title}
        </h1>

        {article.subtitle ? (
          <p className="text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
            {article.subtitle}
          </p>
        ) : null}

        <AuthorsMetaStrip article={article} numeralStyle={numeralStyle} />

        {td.update_note ? (
          <p
            role="note"
            className="rounded-[var(--radius-control)] border border-border-control bg-surface-subtle px-3.5 py-2.5 text-[length:var(--text-meta)] text-ink-primary"
          >
            <strong className="font-semibold text-accent-primary">آخر تحديث: </strong>
            {td.update_note}
          </p>
        ) : null}

        {td.source_name ? (
          <p className="text-[length:var(--text-caption)] text-ink-muted">
            المصدر الأساسي: <span className="font-medium text-ink-secondary">{td.source_name}</span>
          </p>
        ) : null}

        {controlsBlock}
        <HighlightsBox title="في سطور" highlights={highlights} />
        <CoverImageFigure article={article} />
      </header>
    );
  }

  // 3. ARTICLE / OPINION (مقال)
  if (article.type === "article") {
    const subtypeLabel = td.article_subtype
      ? ARTICLE_SUBTYPE_LABELS[td.article_subtype as ArticleSubtype]
      : "";

    return (
      <header
        data-article-template="article"
        className="mx-auto max-w-[var(--measure-article-max)] space-y-6"
      >
        <Breadcrumbs
          items={[
            { label: section.label, href: section.href },
            { label: article.title },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="contentType" articleType="article" />
          {subtypeLabel ? (
            <span className="text-[length:var(--text-caption)] font-semibold text-accent-primary">
              {subtypeLabel}
            </span>
          ) : null}
          {article.kicker ? (
            <span className="text-[length:var(--text-caption)] text-ink-muted">
              · {article.kicker}
            </span>
          ) : null}
        </div>

        <h1 className="font-article text-[length:var(--text-display)] font-bold leading-[var(--leading-display)] text-ink-primary">
          {article.title}
        </h1>

        {article.subtitle ? (
          <p className="font-article text-[length:var(--text-h3)] leading-[var(--leading-article)] text-ink-secondary">
            {article.subtitle}
          </p>
        ) : null}

        <AuthorsMetaStrip
          article={article}
          numeralStyle={numeralStyle}
          emphasized
        />

        {td.show_opinion_disclaimer ? (
          <p
            role="note"
            className="rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle px-4 py-3 text-[length:var(--text-caption)] text-ink-secondary"
          >
            ملاحظة تحريرية: يعبّر هذا المقال عن تحليل ورأي كاتبه الشخصي ولا يمثل بالضرورة الموقف المؤسسي لهيئة تحرير روابط.
          </p>
        ) : null}

        {controlsBlock}
        <CoverImageFigure article={article} />
        <HighlightsBox title="نقاط محورية في المقال" highlights={highlights} />
      </header>
    );
  }

  // 4. INTERVIEW (حوار)
  if (article.type === "interview") {
    const guestAvatarOptimized =
      article.guestMediaUrl &&
      (article.guestMediaUrl.startsWith("/") ||
        article.guestMediaUrl.includes(".supabase.co/"));

    return (
      <header
        data-article-template="interview"
        className="mx-auto max-w-[var(--measure-article-max)] space-y-6"
      >
        <Breadcrumbs
          items={[
            { label: section.label, href: section.href },
            { label: article.title },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="contentType" articleType="interview" />
          {article.kicker ? (
            <span className="text-[length:var(--text-meta)] font-semibold text-accent-primary">
              {article.kicker}
            </span>
          ) : null}
        </div>

        <h1 className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary">
          {article.title}
        </h1>

        {article.subtitle ? (
          <p className="text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
            {article.subtitle}
          </p>
        ) : null}

        <AuthorsMetaStrip article={article} numeralStyle={numeralStyle} />

        {td.guest_name ? (
          <aside
            aria-label="بطاقة الضيف"
            className="flex flex-col items-start gap-4 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5 sm:flex-row sm:items-center"
          >
            {article.guestMediaUrl ? (
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-[var(--radius-media)] border border-border-hairline bg-surface-canvas">
                <Image
                  src={article.guestMediaUrl}
                  alt={td.guest_name}
                  fill
                  sizes="80px"
                  unoptimized={!guestAvatarOptimized}
                  className="object-cover"
                />
              </div>
            ) : (
              <div
                aria-hidden="true"
                className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[var(--radius-media)] border border-border-hairline bg-surface-canvas font-article text-[length:var(--text-h1)] font-bold text-ink-secondary"
              >
                {td.guest_name.slice(0, 1)}
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-[length:var(--text-caption)] font-semibold text-accent-primary">
                ضيف الحوار
                {td.interview_date
                  ? ` · ${formatArabicDate(td.interview_date, numeralStyle) || td.interview_date}`
                  : ""}
              </p>
              <h2 className="font-article text-[length:var(--text-h2)] font-bold text-ink-primary">
                <bdi>{td.guest_name}</bdi>
              </h2>
              {td.guest_role ? (
                <p className="text-[length:var(--text-meta)] font-medium text-ink-secondary">
                  {td.guest_role}
                </p>
              ) : null}
              {td.guest_bio ? (
                <p className="text-[length:var(--text-caption)] leading-[var(--leading-meta)] text-ink-muted">
                  {td.guest_bio}
                </p>
              ) : null}
            </div>
          </aside>
        ) : null}

        {td.lead_quote ? (
          <blockquote className="border-s-2 border-accent-primary bg-surface-subtle p-5 font-article text-[length:var(--text-h2)] leading-[var(--leading-article)] text-ink-primary">
            «{td.lead_quote}»
          </blockquote>
        ) : null}

        {controlsBlock}
        <CoverImageFigure article={article} />
      </header>
    );
  }

  // 5. STORY (قصة إنسانية / تجربة)
  if (article.type === "story") {
    const storyFormatLabel = td.story_format
      ? STORY_FORMAT_LABELS[td.story_format as StoryFormat]
      : "قصة إنسانية";

    return (
      <header data-article-template="story" className="space-y-7">
        <div className="mx-auto max-w-[920px] space-y-5">
          <Breadcrumbs
            items={[
              { label: section.label, href: section.href },
              { label: article.title },
            ]}
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="contentType" articleType="story" />
            <span className="text-[length:var(--text-caption)] font-semibold text-accent-primary">
              {storyFormatLabel}
            </span>
            {article.kicker ? (
              <span className="text-[length:var(--text-caption)] text-ink-muted">
                · {article.kicker}
              </span>
            ) : null}
          </div>

          <h1 className="font-article text-[length:var(--text-display)] font-bold leading-[var(--leading-display)] text-ink-primary">
            {article.title}
          </h1>

          {article.subtitle ? (
            <p className="max-w-3xl font-article text-[length:var(--text-h3)] leading-[var(--leading-article)] text-ink-secondary">
              {article.subtitle}
            </p>
          ) : null}

          <AuthorsMetaStrip article={article} numeralStyle={numeralStyle} />

          {td.narrator || td.duration ? (
            <div className="flex flex-wrap items-center gap-4 text-[length:var(--text-caption)] text-ink-secondary">
              {td.narrator ? <span>السرد: {td.narrator}</span> : null}
              {td.duration ? <span>المدة الموثّقة: {td.duration}</span> : null}
            </div>
          ) : null}
        </div>

        <CoverImageFigure article={article} wide />

        {td.privacy_names_changed ? (
          <p
            role="note"
            className="mx-auto flex max-w-[var(--measure-article-max)] items-center gap-2 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle px-4 py-3 text-[length:var(--text-caption)] text-ink-secondary"
          >
            <UserCheck
              size={15}
              strokeWidth={1.5}
              className="shrink-0 text-accent-calm"
              aria-hidden="true"
            />
            <span>
              تنويه خصوصية: تم تغيير الأسماء وبعض التفاصيل المعرّفة حمايةً لخصوصية أصحاب التجربة.
            </span>
          </p>
        ) : null}

        {controlsBlock}
        <ChapterOutlineNav chapters={chapters} numeralStyle={numeralStyle} />
      </header>
    );
  }

  // 6. DATA_REPORT (تقرير بيانات)
  const safeDatasetUrl = sanitizeExternalHref(td.dataset_url ?? null);

  return (
    <header
      data-article-template="data_report"
      className="mx-auto max-w-[var(--measure-article-max)] space-y-6"
    >
      <Breadcrumbs
        items={[
          { label: section.label, href: section.href },
          { label: article.title },
        ]}
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <Badge variant="contentType" articleType="data_report" />
        {article.kicker ? (
          <span className="text-[length:var(--text-meta)] font-semibold text-accent-primary">
            {article.kicker}
          </span>
        ) : null}
      </div>

      <h1 className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary">
        {article.title}
      </h1>

      {article.subtitle ? (
        <p className="text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
          {article.subtitle}
        </p>
      ) : null}

      <AuthorsMetaStrip article={article} numeralStyle={numeralStyle} />

      <aside
        aria-label="بطاقة البيانات والمنهجية"
        className="space-y-3 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[length:var(--text-caption)] font-semibold text-accent-primary">
            <Database size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>بطاقة مجموعة البيانات</span>
          </span>
          {safeDatasetUrl ? (
            <a
              href={safeDatasetUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center gap-1 text-[length:var(--text-caption)] font-medium text-accent-primary underline underline-offset-4"
            >
              <span>ملف البيانات المرجعي</span>
              <ExternalLink size={12} strokeWidth={1.5} aria-hidden="true" />
            </a>
          ) : null}
        </div>

        <dl className="grid grid-cols-1 gap-3 text-[length:var(--text-meta)] sm:grid-cols-3">
          {td.data_source ? (
            <div>
              <dt className="text-[length:var(--text-caption)] text-ink-muted">
                الجهة المصدرية
              </dt>
              <dd className="font-medium text-ink-primary">{td.data_source}</dd>
            </div>
          ) : null}
          {td.collected_at ? (
            <div>
              <dt className="text-[length:var(--text-caption)] text-ink-muted">
                فترة الجمع
              </dt>
              <dd className="font-medium text-ink-primary">{td.collected_at}</dd>
            </div>
          ) : null}
          {td.sample_size ? (
            <div>
              <dt className="text-[length:var(--text-caption)] text-ink-muted">
                حجم العينة
              </dt>
              <dd className="font-medium text-ink-primary">{td.sample_size}</dd>
            </div>
          ) : null}
        </dl>

        {td.methodology_note ? (
          <p className="border-t border-border-hairline pt-3 text-[length:var(--text-caption)] leading-[var(--leading-meta)] text-ink-secondary">
            <strong className="font-semibold text-ink-primary">ملاحظة المنهجية: </strong>
            {td.methodology_note}
          </p>
        ) : null}
      </aside>

      {controlsBlock}
      <HighlightsBox title="أبرز مؤشرات التقرير" highlights={highlights} />
      <CoverImageFigure article={article} />
    </header>
  );
}
