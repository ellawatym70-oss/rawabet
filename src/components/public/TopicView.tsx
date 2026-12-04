"use client";

import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { Pagination } from "@/components/public/Pagination";
import { PublicArticleCard } from "@/components/public/PublicArticleCard";
import { TopicFilterStrip } from "@/components/public/TopicFilterStrip";
import { StateNotice } from "@/components/ui/StateNotice";
import { formatEditorialNumber } from "@/lib/format/arabic";
import type { PublicViewData } from "@/lib/public/view-loaders";
import { PublicView } from "./PublicView";

export function TopicView() {
  return (
    <PublicView view="topic" slugParam="slug">
      {(data) => <TopicContent {...data} />}
    </PublicView>
  );
}

function TopicContent({ topic, articlesPage, allTopics, settings }: PublicViewData<"topic">) {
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
