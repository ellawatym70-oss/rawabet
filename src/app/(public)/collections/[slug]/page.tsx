import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { PublicArticleCard } from "@/components/public/PublicArticleCard";
import { StateNotice } from "@/components/ui/StateNotice";
import { formatEditorialNumber } from "@/lib/format/arabic";
import {
  getCollectionBySlug,
  getPublicSiteSettings,
} from "@/lib/public/queries";

interface CollectionDetailProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: CollectionDetailProps): Promise<Metadata> {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const data = await getCollectionBySlug(decoded);
  if (!data) {
    return { title: "ملف غير موجود" };
  }
  return {
    title: data.collection.title,
    description: data.collection.intro || data.collection.title,
  };
}

async function CollectionDetailLoader({ params }: CollectionDetailProps) {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const [data, settings] = await Promise.all([
    getCollectionBySlug(decoded),
    getPublicSiteSettings(),
  ]);

  if (!data) {
    notFound();
  }

  const numeralStyle = settings.numeralStyle.article;
  const { collection, articles } = data;

  return (
    <div
      className="mx-auto w-full space-y-10 px-4 py-8 md:px-6 md:py-12"
      style={{ maxWidth: "var(--container-max)" }}
    >
      <Breadcrumbs
        items={[
          { label: "ملفات خاصة", href: "/collections" },
          { label: collection.title },
        ]}
      />

      <header className="grid grid-cols-1 items-center gap-6 border-b border-border-hairline pb-8 lg:grid-cols-12">
        <div
          className={
            collection.coverImageUrl
              ? "space-y-4 lg:col-span-7"
              : "max-w-3xl space-y-4 lg:col-span-12"
          }
        >
          <p className="text-[length:var(--text-caption)] font-semibold text-accent-primary">
            ملف خاص · {formatEditorialNumber(articles.length, numeralStyle)} مواد
          </p>
          <h1 className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary">
            {collection.title}
          </h1>
          {collection.intro ? (
            <p className="text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
              {collection.intro}
            </p>
          ) : null}
        </div>

        {collection.coverImageUrl ? (
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle lg:col-span-5">
            <Image
              src={collection.coverImageUrl}
              alt={collection.coverAltText}
              fill
              sizes="(max-width: 1024px) 100vw, 480px"
              priority
              unoptimized={!collection.coverImageUrl.includes(".supabase.co/")}
              className="object-cover"
            />
          </div>
        ) : null}
      </header>

      {articles.length === 0 ? (
        <StateNotice
          variant="empty"
          title="لا توجد مواد منشورة ضمن هذا الملف حالياً"
          description="ستُضاف المواد المتصلة بهذا الملف فور جاهزيتها ونشرها."
          actionLabel="كل الملفات الخاصة"
          actionHref="/collections"
        />
      ) : (
        <div className="max-w-4xl">
          {articles.map((article, idx) => (
            <div key={article.id} className="space-y-1">
              <p className="pt-4 text-[length:var(--text-caption)] font-semibold text-ink-muted">
                المادة {formatEditorialNumber(idx + 1, numeralStyle)} في الترتيب القرائي
              </p>
              <PublicArticleCard
                article={article}
                layout="medium"
                numeralStyle={numeralStyle}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CollectionDetailPage({
  params,
}: CollectionDetailProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[var(--container-max)] px-4 py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
          جاري تحميل مواد الملف…
        </div>
      }
    >
      <CollectionDetailLoader params={params} />
    </Suspense>
  );
}
