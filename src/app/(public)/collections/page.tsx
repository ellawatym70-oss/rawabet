import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, FolderKanban } from "lucide-react";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { StateNotice } from "@/components/ui/StateNotice";
import { formatEditorialNumber } from "@/lib/format/arabic";
import {
  getPublicSiteSettings,
  getPublishedCollections,
} from "@/lib/public/queries";

export const metadata: Metadata = {
  title: "ملفات خاصة",
  description:
    "ملفات تحريرية مجمّعة تربط التحقيقات والحوارات والتقارير حول قضية رقمية واحدة.",
};

async function CollectionsListLoader() {
  const [collections, settings] = await Promise.all([
    getPublishedCollections(),
    getPublicSiteSettings(),
  ]);
  const numeralStyle = settings.numeralStyle.article;

  return (
    <div
      className="mx-auto w-full space-y-8 px-4 py-8 md:px-6 md:py-12"
      style={{ maxWidth: "var(--container-max)" }}
    >
      <Breadcrumbs items={[{ label: "ملفات خاصة" }]} />

      <header className="max-w-3xl space-y-3 border-b border-border-hairline pb-6">
        <h1 className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary">
          الملفات الخاصة
        </h1>
        <p className="text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
          تجميعات تحريرية مخصّصة للقراءة المترابطة، تضم تحقيقات وبيانات وحوارات حول ظاهرة واحدة بترتيب قرائي مقصود.
        </p>
      </header>

      {collections.length === 0 ? (
        <StateNotice
          variant="empty"
          title="لا توجد ملفات خاصة منشورة بعد"
          description="عند اكتمال تجميع أي ملف صحفي متكامل سيظهر هنا مع مواده المرتبطة."
          actionLabel="استكشف الأرشيف"
          actionHref="/archive"
        />
      ) : (
        <div className="max-w-4xl divide-y divide-border-hairline">
          {collections.map((col) => (
            <article
              key={col.id}
              className="flex flex-col items-start gap-5 py-6 sm:flex-row"
            >
              {col.coverImageUrl ? (
                <Link
                  href={`/collections/${col.slug}`}
                  tabIndex={-1}
                  aria-hidden="true"
                  className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle sm:w-52"
                >
                  <Image
                    src={col.coverImageUrl}
                    alt={col.coverAltText}
                    fill
                    sizes="(max-width: 640px) 100vw, 208px"
                    loading="lazy"
                    decoding="async"
                    unoptimized={!col.coverImageUrl.includes(".supabase.co/")}
                    className="object-cover"
                  />
                </Link>
              ) : null}

              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="flex items-center gap-2 text-[length:var(--text-caption)] font-medium text-accent-primary">
                  <FolderKanban size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    {formatEditorialNumber(col.itemCount, numeralStyle)} مواد ضمن الملف
                  </span>
                </div>

                <h2 className="font-article text-[length:var(--text-h2)] font-bold leading-[var(--leading-h2)] text-ink-primary">
                  <Link
                    href={`/collections/${col.slug}`}
                    className="transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                  >
                    {col.title}
                  </Link>
                </h2>

                {col.intro ? (
                  <p className="text-[length:var(--text-meta)] leading-[var(--leading-ui)] text-ink-secondary">
                    {col.intro}
                  </p>
                ) : null}

                <Link
                  href={`/collections/${col.slug}`}
                  className="inline-flex min-h-[36px] items-center gap-1.5 text-[length:var(--text-meta)] font-medium text-accent-primary hover:text-accent-primary-hover"
                >
                  <span>عرض مواد الملف</span>
                  <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CollectionsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[var(--container-max)] px-4 py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
          جاري تحميل الملفات الخاصة…
        </div>
      }
    >
      <CollectionsListLoader />
    </Suspense>
  );
}
