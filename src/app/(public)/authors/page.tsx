import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { StateNotice } from "@/components/ui/StateNotice";
import { formatEditorialNumber } from "@/lib/format/arabic";
import {
  getPublicAuthors,
  getPublicSiteSettings,
} from "@/lib/public/queries";

export const metadata: Metadata = {
  title: "الكتّاب وفريق التحرير",
  description:
    "تعرّف على الصحفيين والباحثين والكتّاب المشاركين في تحرير مواد روابط.",
};

async function AuthorsListLoader() {
  const [authors, settings] = await Promise.all([
    getPublicAuthors(),
    getPublicSiteSettings(),
  ]);
  const numeralStyle = settings.numeralStyle.article;

  return (
    <div
      className="mx-auto w-full space-y-8 px-4 py-8 md:px-6 md:py-12"
      style={{ maxWidth: "var(--container-max)" }}
    >
      <Breadcrumbs items={[{ label: "الكتّاب" }]} />

      <header className="max-w-3xl space-y-3 border-b border-border-hairline pb-6">
        <h1 className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary">
          الكتّاب وهيئة التحرير
        </h1>
        <p className="text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
          الأصوات الصحفية والبحثية التي تُعدّ وتُدقق المواد المنشورة على روابط.
        </p>
      </header>

      {authors.length === 0 ? (
        <StateNotice
          variant="empty"
          title="لم تُنشر ملفات الكتّاب بعد"
          description="ستظهر ملفات هيئة التحرير ومساهماتهم المنشورة هنا تباعاً."
          actionLabel="عن روابط"
          actionHref="/about"
        />
      ) : (
        <div className="max-w-4xl divide-y divide-border-hairline">
          {authors.map((author) => (
            <article
              key={author.id}
              className="flex flex-col items-start justify-between gap-4 py-6 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-4">
                {author.avatarUrl ? (
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle">
                    <Image
                      src={author.avatarUrl}
                      alt={author.avatarAlt}
                      fill
                      sizes="56px"
                      loading="lazy"
                      decoding="async"
                      unoptimized={!author.avatarUrl.includes(".supabase.co/")}
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <div
                    aria-hidden="true"
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle font-article text-[length:var(--text-h3)] font-bold text-ink-secondary"
                  >
                    {author.fullName.slice(0, 1)}
                  </div>
                )}

                <div className="space-y-1.5">
                  <h2 className="font-article text-[length:var(--text-h2)] font-bold leading-[var(--leading-h2)] text-ink-primary">
                    <Link
                      href={`/authors/${encodeURIComponent(author.slug)}`}
                      className="transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                    >
                      <bdi>{author.fullName}</bdi>
                    </Link>
                  </h2>
                  {author.bio ? (
                    <p className="max-w-2xl text-[length:var(--text-meta)] leading-[var(--leading-meta)] text-ink-secondary">
                      {author.bio}
                    </p>
                  ) : null}
                  <p className="text-[length:var(--text-caption)] text-ink-muted">
                    {formatEditorialNumber(author.publishedCount, numeralStyle)}{" "}
                    مادة منشورة
                  </p>
                </div>
              </div>

              <Link
                href={`/authors/${encodeURIComponent(author.slug)}`}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 text-[length:var(--text-meta)] font-medium text-accent-primary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary-hover"
              >
                <span>مواد الكاتب</span>
                <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AuthorsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[var(--container-max)] px-4 py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
          جاري تحميل قائمة الكتّاب…
        </div>
      }
    >
      <AuthorsListLoader />
    </Suspense>
  );
}
