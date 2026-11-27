import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { Pagination } from "@/components/public/Pagination";
import { PublicArticleCard } from "@/components/public/PublicArticleCard";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { StateNotice } from "@/components/ui/StateNotice";
import {
  formatEditorialNumber,
  type JournalisticSectionType,
  PUBLIC_SECTIONS,
} from "@/lib/format/arabic";
import {
  getPublicSiteSettings,
  getPublicTopics,
  getPublishedArticlesPage,
} from "@/lib/public/queries";

export const metadata: Metadata = {
  title: "الأرشيف الكامل",
  description:
    "تصفّح التسلسل الزمني الكامل للمواد والتحقيقات والحوارات والتقارير المنشورة على روابط.",
};

const VALID_TYPES = new Set<JournalisticSectionType>([
  "news",
  "investigation",
  "article",
  "story",
  "interview",
  "data_report",
]);

interface ArchivePageProps {
  searchParams: Promise<{ type?: string; angle?: string; page?: string }>;
}

async function ArchiveLoader({ searchParams }: ArchivePageProps) {
  const raw = await searchParams;
  const typeParam = typeof raw.type === "string" ? raw.type.trim() : "";
  const angleParam = typeof raw.angle === "string" ? raw.angle.trim() : "";
  const parsedPage = Number.parseInt(raw.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const selectedType = VALID_TYPES.has(typeParam as JournalisticSectionType)
    ? (typeParam as JournalisticSectionType)
    : undefined;

  const [articlesPage, topics, settings] = await Promise.all([
    getPublishedArticlesPage({
      page,
      limit: 15,
      type: selectedType,
      angleSlug: angleParam || undefined,
    }),
    getPublicTopics(),
    getPublicSiteSettings(),
  ]);

  const numeralStyle = settings.numeralStyle.article;
  const hasFilter = Boolean(selectedType || angleParam);

  return (
    <div
      className="mx-auto w-full space-y-8 px-4 py-8 md:px-6 md:py-12"
      style={{ maxWidth: "var(--container-max)" }}
    >
      <Breadcrumbs items={[{ label: "الأرشيف الكامل" }]} />

      <header className="max-w-3xl space-y-3">
        <h1 className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary">
          الأرشيف الكامل
        </h1>
        <p className="text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
          جميع المواد المنشورة مرتّبة زمنياً من الأحدث، مع إمكانية التصفية الهادئة بالقسم الصحفي أو الموضوع.
        </p>
        {articlesPage.totalCount > 0 ? (
          <p className="text-[length:var(--text-caption)] text-ink-muted">
            {formatEditorialNumber(articlesPage.totalCount, numeralStyle)} مادة منشورة
          </p>
        ) : null}
      </header>

      <form
        action="/archive"
        method="GET"
        className="grid grid-cols-1 items-end gap-4 rounded-[var(--radius-container)] border border-border-hairline bg-surface-subtle p-4 md:grid-cols-12"
      >
        <FormField
          htmlFor="archive-type"
          label="القسم الصحفي"
          className="md:col-span-4"
        >
          <Select
            id="archive-type"
            name="type"
            defaultValue={selectedType ?? ""}
          >
            <option value="">كل الأقسام</option>
            {PUBLIC_SECTIONS.map((sec) => (
              <option key={sec.type} value={sec.type}>
                {sec.label}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField
          htmlFor="archive-angle"
          label="الموضوع"
          className="md:col-span-5"
        >
          <Select id="archive-angle" name="angle" defaultValue={angleParam}>
            <option value="">كل الموضوعات</option>
            {topics.map((t) => (
              <option key={t.id} value={t.slug}>
                {t.name}
              </option>
            ))}
          </Select>
        </FormField>

        <div className="flex flex-wrap items-center gap-2 md:col-span-3">
          <Button type="submit" variant="primary" size="public" className="flex-1">
            تطبيق التصفية
          </Button>
          {hasFilter ? (
            <Link
              href="/archive"
              className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] border border-border-control bg-surface-elevated px-3 text-[length:var(--text-meta)] text-ink-secondary hover:text-ink-primary"
            >
              إعادة تعيين
            </Link>
          ) : null}
        </div>
      </form>

      {articlesPage.items.length === 0 ? (
        <StateNotice
          variant="empty"
          title={
            hasFilter
              ? "لا توجد مواد مطابقة للتصفية الحالية"
              : "الأرشيف فارغ حالياً"
          }
          description={
            hasFilter
              ? "جرّب توسيع التصفية أو إزالتها لاستعراض بقية المواد."
              : "ستُنظم هنا كل المواد المنشورة زمنياً فور صدورها."
          }
          actionLabel={hasFilter ? "عرض كل الأرشيف" : "العودة إلى الرئيسية"}
          actionHref={hasFilter ? "/archive" : "/"}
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
        basePath="/archive"
        currentPage={articlesPage.page}
        totalPages={articlesPage.totalPages}
        searchParams={{
          type: selectedType,
          angle: angleParam || undefined,
        }}
        numeralStyle={numeralStyle}
      />
    </div>
  );
}

export default function ArchivePage({ searchParams }: ArchivePageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[var(--container-max)] px-4 py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
          جاري تحميل الأرشيف…
        </div>
      }
    >
      <ArchiveLoader searchParams={searchParams} />
    </Suspense>
  );
}
