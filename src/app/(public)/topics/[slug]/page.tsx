import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { Pagination } from "@/components/public/Pagination";
import { PublicArticleCard } from "@/components/public/PublicArticleCard";
import { TopicFilterStrip } from "@/components/public/TopicFilterStrip";
import { StateNotice } from "@/components/ui/StateNotice";
import { formatEditorialNumber } from "@/lib/format/arabic";
import {
  getPublicSiteSettings,
  getPublicTopicBySlug,
  getPublicTopics,
  getPublishedArticlesPage,
} from "@/lib/public/queries";

interface TopicPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const topic = await getPublicTopicBySlug(decodeURIComponent(slug));
  if (!topic) {
    return { title: "موضوع غير موجود" };
  }
  return {
    title: `موضوع: ${topic.name}`,
    description: `تصفّح جميع المواد والتحقيقات المصنّفة تحت موضوع «${topic.name}» في منصة روابط.`,
  };
}

async function TopicPageLoader({ params, searchParams }: TopicPageProps) {
  const [{ slug }, rawSearch] = await Promise.all([params, searchParams]);
  const decodedSlug = decodeURIComponent(slug);
  const topic = await getPublicTopicBySlug(decodedSlug);

  if (!topic) {
    notFound();
  }

  const parsedPage = Number.parseInt(rawSearch.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const [articlesPage, allTopics, settings] = await Promise.all([
    getPublishedArticlesPage({ page, limit: 12, angleSlug: topic.slug }),
    getPublicTopics(),
    getPublicSiteSettings(),
  ]);

  const numeralStyle = settings.numeralStyle.article;

  return (
    <div
      className="mx-auto w-full space-y-8 px-4 py-8 md:px-6 md:py-12"
      style={{ maxWidth: "var(--container-max)" }}
    >
      <Breadcrumbs
        items={[
          { label: "الأرشيف", href: "/archive" },
          { label: topic.name },
        ]}
      />

      <header className="max-w-3xl space-y-3">
        <p className="text-[length:var(--text-caption)] font-semibold text-accent-primary">
          موضوع تحريري
        </p>
        <h1 className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary">
          {topic.name}
        </h1>
        <p className="text-[length:var(--text-meta)] text-ink-secondary">
          {formatEditorialNumber(articlesPage.totalCount, numeralStyle)} مادة منشورة مرتبطة بهذا الموضوع.
        </p>
      </header>

      <TopicFilterStrip
        topics={allTopics}
        activeSlug={topic.slug}
        allLabel="كل الأرشيف"
        buildHref={(nextSlug) =>
          nextSlug ? `/topics/${encodeURIComponent(nextSlug)}` : "/archive"
        }
      />

      {articlesPage.items.length === 0 ? (
        <StateNotice
          variant="empty"
          title={`لا توجد مواد منشورة تحت «${topic.name}» بعد`}
          description="يمكنك استكشاف بقية الموضوعات أو الاطلاع على الأرشيف الكامل للمنصة."
          actionLabel="الأرشيف الكامل"
          actionHref="/archive"
        />
      ) : (
        <div className="max-w-4xl">
          {articlesPage.items.map((article) => (
            <PublicArticleCard
              key={article.id}
              article={article}
              layout="list"
              numeralStyle={numeralStyle}
            />
          ))}
        </div>
      )}

      <Pagination
        basePath={`/topics/${encodeURIComponent(topic.slug)}`}
        currentPage={articlesPage.page}
        totalPages={articlesPage.totalPages}
        numeralStyle={numeralStyle}
      />
    </div>
  );
}

export default function TopicPage({ params, searchParams }: TopicPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[var(--container-max)] px-4 py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
          جاري تحميل مواد الموضوع…
        </div>
      }
    >
      <TopicPageLoader params={params} searchParams={searchParams} />
    </Suspense>
  );
}
