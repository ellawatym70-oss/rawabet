import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { Pagination } from "@/components/public/Pagination";
import { PublicArticleCard } from "@/components/public/PublicArticleCard";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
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
  searchPublicArticles,
} from "@/lib/public/queries";

export const metadata: Metadata = {
  title: "البحث",
  description:
    "ابحث في المقالات والتحقيقات والتقارير العربية المنشورة على منصة روابط.",
};

const VALID_TYPES = new Set<JournalisticSectionType>([
  "news",
  "investigation",
  "article",
  "story",
  "interview",
  "data_report",
]);

interface SearchPageProps {
  searchParams: Promise<{
    q?: string;
    type?: string;
    angle?: string;
    page?: string;
  }>;
}

async function SearchLoader({ searchParams }: SearchPageProps) {
  const raw = await searchParams;
  const q = typeof raw.q === "string" ? raw.q.trim() : "";
  const typeParam = typeof raw.type === "string" ? raw.type.trim() : "";
  const angleParam = typeof raw.angle === "string" ? raw.angle.trim() : "";
  const parsedPage = Number.parseInt(raw.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const selectedType = VALID_TYPES.has(typeParam as JournalisticSectionType)
    ? (typeParam as JournalisticSectionType)
    : undefined;

  const [results, topics, settings] = await Promise.all([
    searchPublicArticles({
      q,
      type: selectedType,
      angleSlug: angleParam || undefined,
      page,
      limit: 12,
    }),
    getPublicTopics(),
    getPublicSiteSettings(),
  ]);

  const numeralStyle = settings.numeralStyle.article;
  const hasCriteria = Boolean(q || selectedType || angleParam);

  return (
    <div
      className="mx-auto w-full space-y-8 px-4 py-8 md:px-6 md:py-12"
      style={{ maxWidth: "var(--container-max)" }}
    >
      <Breadcrumbs items={[{ label: "البحث" }]} />

      <header className="max-w-3xl space-y-3">
        <h1 className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary">
          البحث في الأرشيف
        </h1>
        <p className="text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
          بحث عربي يدعم التطبيع الإملائي (الهمزات والتاء المربوطة وتجاهل التشكيل) في العناوين والمتون.
        </p>
      </header>

      <form
        action="/search"
        method="GET"
        className="grid grid-cols-1 items-end gap-4 rounded-[var(--radius-container)] border border-border-hairline bg-surface-subtle p-4 md:grid-cols-12"
      >
        <FormField
          htmlFor="search-query-input"
          label="عبارة البحث"
          className="md:col-span-5"
        >
          <div className="relative">
            <Search
              size={17}
              strokeWidth={1.5}
              aria-hidden="true"
              className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-ink-muted"
            />
            <Input
              id="search-query-input"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="اكتب كلمة أو موضوعاً..."
              className="ps-10"
            />
          </div>
        </FormField>

        <FormField
          htmlFor="search-type-select"
          label="القسم"
          className="md:col-span-2"
        >
          <Select
            id="search-type-select"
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
          htmlFor="search-angle-select"
          label="الموضوع"
          className="md:col-span-3"
        >
          <Select
            id="search-angle-select"
            name="angle"
            defaultValue={angleParam}
          >
            <option value="">كل الموضوعات</option>
            {topics.map((t) => (
              <option key={t.id} value={t.slug}>
                {t.name}
              </option>
            ))}
          </Select>
        </FormField>

        <div className="flex items-center gap-2 md:col-span-2">
          <Button type="submit" variant="primary" size="public" className="w-full">
            بحث
          </Button>
        </div>
      </form>

      {hasCriteria ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline pb-3 text-[length:var(--text-meta)] text-ink-secondary">
          <p>
            عُثر على{" "}
            <strong className="font-semibold text-ink-primary">
              {formatEditorialNumber(results.totalCount, numeralStyle)}
            </strong>{" "}
            نتيجة{q ? ` عن «${q}»` : ""}.
          </p>
          <Link
            href="/search"
            className="text-accent-primary hover:text-accent-primary-hover"
          >
            مسح البحث
          </Link>
        </div>
      ) : null}

      {results.items.length === 0 ? (
        <StateNotice
          variant="empty"
          title={
            hasCriteria
              ? "لم يُعثر على نتائج مطابقة"
              : "ابدأ بكتابة كلمة بحث أو اختر قسماً"
          }
          description={
            hasCriteria
              ? "جرّب صيغة أبسط أو إزالة تصفية القسم أو الموضوع."
              : "تظهر هنا النتائج مرتّبة حسب الصلة وتاريخ النشر."
          }
          actionLabel={hasCriteria ? "عرض أحدث المواد" : "تصفّح الأرشيف"}
          actionHref={hasCriteria ? "/search" : "/archive"}
        />
      ) : (
        <div className="max-w-4xl">
          {results.items.map((article) => (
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
        basePath="/search"
        currentPage={results.page}
        totalPages={results.totalPages}
        searchParams={{
          q: q || undefined,
          type: selectedType,
          angle: angleParam || undefined,
        }}
        numeralStyle={numeralStyle}
      />
    </div>
  );
}

export default function SearchPage({ searchParams }: SearchPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[var(--container-max)] px-4 py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
          جاري البحث…
        </div>
      }
    >
      <SearchLoader searchParams={searchParams} />
    </Suspense>
  );
}
