import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { Pagination } from "@/components/public/Pagination";
import { PublicArticleCard } from "@/components/public/PublicArticleCard";
import { StateNotice } from "@/components/ui/StateNotice";
import { formatEditorialNumber } from "@/lib/format/arabic";
import {
  getPublicAuthorBySlug,
  getPublicSiteSettings,
  getPublishedArticlesPage,
} from "@/lib/public/queries";

interface AuthorDetailProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const author = await getPublicAuthorBySlug(decodeURIComponent(slug));
  if (!author) {
    return { title: "كاتب غير موجود" };
  }
  return {
    title: author.fullName,
    description: author.bio || `المواد المنشورة لـ ${author.fullName} على منصة روابط.`,
  };
}

async function AuthorDetailLoader({ params, searchParams }: AuthorDetailProps) {
  const [{ slug }, rawSearch] = await Promise.all([params, searchParams]);
  const decodedSlug = decodeURIComponent(slug);
  const author = await getPublicAuthorBySlug(decodedSlug);

  if (!author) {
    notFound();
  }

  const parsedPage = Number.parseInt(rawSearch.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const [articlesPage, settings] = await Promise.all([
    getPublishedArticlesPage({ page, limit: 12, authorId: author.id }),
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
          { label: "الكتّاب", href: "/authors" },
          { label: author.fullName },
        ]}
      />

      <header className="flex flex-col items-start gap-5 border-b border-border-hairline pb-8 sm:flex-row sm:items-center">
        {author.avatarUrl ? (
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle">
            <Image
              src={author.avatarUrl}
              alt={author.avatarAlt}
              fill
              sizes="80px"
              priority
              unoptimized={!author.avatarUrl.includes(".supabase.co/")}
              className="object-cover"
            />
          </div>
        ) : (
          <div
            aria-hidden="true"
            className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle font-article text-[length:var(--text-h1)] font-bold text-ink-secondary"
          >
            {author.fullName.slice(0, 1)}
          </div>
        )}

        <div className="max-w-2xl space-y-2">
          <h1 className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary">
            <bdi>{author.fullName}</bdi>
          </h1>
          {author.bio ? (
            <p className="text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
              {author.bio}
            </p>
          ) : null}
          <p className="text-[length:var(--text-caption)] text-ink-muted">
            {formatEditorialNumber(articlesPage.totalCount, numeralStyle)} مادة منشورة
          </p>
        </div>
      </header>

      {articlesPage.items.length === 0 ? (
        <StateNotice
          variant="empty"
          title="لا توجد مواد منشورة لهذا الكاتب بعد"
          description="ستظهر جميع المقالات والتحقيقات والمساهمات المنشورة هنا فور اعتمادها."
          actionLabel="عودة إلى الكتّاب"
          actionHref="/authors"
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
        basePath={`/authors/${encodeURIComponent(author.slug)}`}
        currentPage={articlesPage.page}
        totalPages={articlesPage.totalPages}
        numeralStyle={numeralStyle}
      />
    </div>
  );
}

export default function AuthorDetailPage({
  params,
  searchParams,
}: AuthorDetailProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[var(--container-max)] px-4 py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
          جاري تحميل صفحة الكاتب…
        </div>
      }
    >
      <AuthorDetailLoader params={params} searchParams={searchParams} />
    </Suspense>
  );
}
