import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { Pagination } from "@/components/public/Pagination";
import { PublicArticleCard } from "@/components/public/PublicArticleCard";
import { TopicFilterStrip } from "@/components/public/TopicFilterStrip";
import { StateNotice } from "@/components/ui/StateNotice";
import { formatEditorialNumber, getSectionByUrlSlug, PUBLIC_SECTIONS } from "@/lib/format/arabic";
import {
  getPublicSiteSettings,
  getPublicTopics,
  getPublishedArticlesPage,
} from "@/lib/public/queries";

export function generateStaticParams() {
  return PUBLIC_SECTIONS.map((sec) => ({ section: sec.urlSlug }));
}

interface SectionPageProps {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ page?: string; angle?: string }>;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  const descriptor = getSectionByUrlSlug(section);
  if (!descriptor) {
    return { title: "قسم غير موجود" };
  }
  return {
    title: descriptor.heading,
    description: descriptor.description,
  };
}

async function SectionContentLoader({
  params,
  searchParams,
}: SectionPageProps) {
  const [{ section }, rawSearch] = await Promise.all([params, searchParams]);
  const descriptor = getSectionByUrlSlug(section);
  if (!descriptor) {
    notFound();
  }

  const parsedPage = Number.parseInt(rawSearch.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const angleSlug =
    typeof rawSearch.angle === "string" ? rawSearch.angle.trim() : "";

  const [articlesPage, topics, settings] = await Promise.all([
    getPublishedArticlesPage({
      page,
      limit: 12,
      type: descriptor.type,
      angleSlug: angleSlug || undefined,
    }),
    getPublicTopics(),
    getPublicSiteSettings(),
  ]);

  const numeralStyle = settings.numeralStyle.article;

  return (
    <div
      className="mx-auto w-full space-y-8 px-4 py-8 md:px-6 md:py-12"
      style={{ maxWidth: "var(--container-max)" }}
    >
      <Breadcrumbs items={[{ label: descriptor.label }]} />

      <header className="max-w-3xl space-y-3">
        <h1 className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary">
          {descriptor.heading}
        </h1>
        <p className="text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
          {descriptor.description}
        </p>
        {articlesPage.totalCount > 0 ? (
          <p className="text-[length:var(--text-caption)] text-ink-muted">
            {formatEditorialNumber(articlesPage.totalCount, numeralStyle)} مادة منشورة
          </p>
        ) : null}
      </header>

      <TopicFilterStrip
        topics={topics}
        activeSlug={angleSlug}
        buildHref={(nextAngle) =>
          nextAngle
            ? `${descriptor.href}?angle=${encodeURIComponent(nextAngle)}`
            : descriptor.href
        }
      />

      {articlesPage.items.length === 0 ? (
        <StateNotice
          variant="empty"
          title={`لا توجد مواد منشورة في قسم «${descriptor.label}» بعد`}
          description={
            angleSlug
              ? "جرّب إزالة مرشّح الموضوع لعرض بقية المواد المنشورة في هذا القسم أو استكشف الأرشيف."
              : "تعمل غرفة التحرير على إعداد مواد هذا القسم ومراجعتها قبل النشر."
          }
          actionLabel={angleSlug ? "عرض كل القسم" : "العودة إلى الرئيسية"}
          actionHref={angleSlug ? descriptor.href : "/"}
        />
      ) : (
        <div className="max-w-4xl">
          {articlesPage.items.map((article, idx) => (
            <PublicArticleCard
              key={article.id}
              article={article}
              layout={idx === 0 && page === 1 && !angleSlug ? "medium" : "list"}
              numeralStyle={numeralStyle}
            />
          ))}
        </div>
      )}

      <Pagination
        basePath={descriptor.href}
        currentPage={articlesPage.page}
        totalPages={articlesPage.totalPages}
        searchParams={angleSlug ? { angle: angleSlug } : undefined}
        numeralStyle={numeralStyle}
      />
    </div>
  );
}

export default function SectionPage({
  params,
  searchParams,
}: SectionPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[var(--container-max)] px-4 py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
          جاري تحميل مواد القسم…
        </div>
      }
    >
      <SectionContentLoader params={params} searchParams={searchParams} />
    </Suspense>
  );
}
