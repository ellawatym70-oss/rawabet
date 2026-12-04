"use client";

import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { EditorialFeedLayout } from "@/components/public/EditorialFeedLayout";
import { Pagination } from "@/components/public/Pagination";
import { TopicFilterStrip } from "@/components/public/TopicFilterStrip";
import { StateNotice } from "@/components/ui/StateNotice";
import { formatEditorialNumber } from "@/lib/format/arabic";
import type { PublicViewData } from "@/lib/public/view-loaders";
import { PublicView } from "./PublicView";

export function SectionView() {
  return (
    <PublicView view="section" slugParam="section">
      {(data) => <SectionContent {...data} />}
    </PublicView>
  );
}

function SectionContent({ articlesPage, topics, settings, descriptor, angleSlug }: PublicViewData<"section">) {
  const numeralStyle = settings.numeralStyle.article;

  return (
    <EditorialFeedLayout
      railTitle={`فهرس ${descriptor.label}`}
      railItems={articlesPage.items}
      feedArticles={articlesPage.items}
      numeralStyle={numeralStyle}
      emphasizeLead={articlesPage.page === 1 && !angleSlug}
      showRailTypeBadge={false}
      headerSlot={
        <div className="space-y-6">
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
        </div>
      }
      emptySlot={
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
      }
      footerSlot={
        <Pagination
          basePath={descriptor.href}
          currentPage={articlesPage.page}
          totalPages={articlesPage.totalPages}
          searchParams={angleSlug ? { angle: angleSlug } : undefined}
          numeralStyle={numeralStyle}
        />
      }
    />
  );
}
