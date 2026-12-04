"use client";

import Image from "next/image";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { Pagination } from "@/components/public/Pagination";
import { PublicArticleCard } from "@/components/public/PublicArticleCard";
import { StateNotice } from "@/components/ui/StateNotice";
import { formatEditorialNumber } from "@/lib/format/arabic";
import type { PublicViewData } from "@/lib/public/view-loaders";
import { PublicView } from "./PublicView";

export function CollectionView() {
  return (
    <PublicView view="collection" slugParam="slug">
      {(data) => <CollectionContent {...data} />}
    </PublicView>
  );
}

function CollectionContent({ data, settings }: PublicViewData<"collection">) {
  const numeralStyle = settings.numeralStyle.article;
  const { collection, articles, pagination } = data;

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
            ملف خاص · {formatEditorialNumber(collection.itemCount, numeralStyle)} مواد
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
          headingAs="h2"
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
                المادة {formatEditorialNumber(pagination.offset + idx + 1, numeralStyle)} في الترتيب القرائي
              </p>
              <PublicArticleCard
                article={article}
                layout="medium"
                numeralStyle={numeralStyle}
              />
            </div>
          ))}
          <Pagination
            basePath={`/collections/${encodeURIComponent(collection.slug)}`}
            currentPage={pagination.page}
            totalPages={pagination.totalPages}
            numeralStyle={numeralStyle}
          />
        </div>
      )}
    </div>
  );
}
