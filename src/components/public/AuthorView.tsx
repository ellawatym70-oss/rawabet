"use client";

import Image from "next/image";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { Pagination } from "@/components/public/Pagination";
import { PublicArticleCard } from "@/components/public/PublicArticleCard";
import { StateNotice } from "@/components/ui/StateNotice";
import { formatEditorialNumber } from "@/lib/format/arabic";
import type { PublicViewData } from "@/lib/public/view-loaders";
import { PublicView } from "./PublicView";

export function AuthorView() {
  return (
    <PublicView view="author" slugParam="slug">
      {(data) => <AuthorContent {...data} />}
    </PublicView>
  );
}

function AuthorContent({ author, articlesPage, settings }: PublicViewData<"author">) {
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
