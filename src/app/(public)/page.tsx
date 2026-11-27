import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, FolderKanban } from "lucide-react";
import { NewsletterForm } from "@/components/public/NewsletterForm";
import { PublicArticleCard } from "@/components/public/PublicArticleCard";
import { Badge } from "@/components/ui/Badge";
import { StateNotice } from "@/components/ui/StateNotice";
import {
  formatEditorialNumber,
  getSectionUrlByType,
} from "@/lib/format/arabic";
import {
  getHybridFrontpageData,
  getPublicSiteSettings,
} from "@/lib/public/queries";

export default async function PublicFrontpage() {
  const [data, settings] = await Promise.all([
    getHybridFrontpageData(),
    getPublicSiteSettings(),
  ]);

  const numeralStyle = settings.numeralStyle.article;

  return (
    <div
      className="mx-auto w-full space-y-12 px-4 py-8 md:space-y-16 md:px-6 md:py-12"
      style={{ maxWidth: "var(--container-max)" }}
    >
      <h1 className="sr-only">
        {settings.siteNameAr} — {settings.taglineAr}
      </h1>

      {!data.hasPublishedContent || !data.hero ? (
        <section
          aria-label="الإصدار الأول قيد الإعداد"
          className="space-y-8"
        >
          <div className="mx-auto max-w-3xl space-y-4 text-center">
            <p className="font-article text-[length:var(--text-display)] font-bold leading-[var(--leading-display)] text-ink-primary">
              {settings.taglineAr}
            </p>
            <p className="text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
              منصة صحفية عربية هادئة وموثقة حول إدمان الشاشات واقتصاد الانتباه وآثارهما على الروابط الإنسانية.
            </p>
          </div>

          <div className="mx-auto max-w-2xl">
            <StateNotice
              variant="empty"
              title="الإصدار الأول قيد الإعداد في غرفة التحرير"
              description="تعمل هيئة التحرير على توثيق ومراجعة المجموعة الافتتاحية من التحقيقات والمواد. يمكنك الاطلاع على رسالتنا ومنهجية التوثيق بينما يجهز العدد الأول."
              actionLabel="تعرّف على روابط ومنهجها"
              actionHref="/about"
            />
          </div>

          <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-center gap-4 text-[length:var(--text-meta)]">
            <Link
              href="/editorial-policy"
              className="inline-flex min-h-[44px] items-center font-medium text-accent-primary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary-hover"
            >
              السياسة التحريرية والمصادر
            </Link>
            <span className="text-border-control" aria-hidden="true">
              ·
            </span>
            <Link
              href="/contact"
              className="inline-flex min-h-[44px] items-center font-medium text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-ink-primary"
            >
              اتصل بغرفة التحرير
            </Link>
          </div>
        </section>
      ) : (
        <>
          {/* Section 1: Hybrid Lead Story + Top 3 Stories */}
          <section aria-label="المادة الافتتاحية وأبرز المنشور" className="space-y-8">
            <PublicArticleCard
              article={data.hero}
              layout="lead"
              numeralStyle={numeralStyle}
            />

            {data.triad.length > 0 ? (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {data.triad.map((item, idx) => (
                  <div
                    key={item.id}
                    className={
                      idx < data.triad.length - 1
                        ? "border-b border-border-hairline pb-5 lg:border-b-0 lg:border-e lg:pb-0 lg:pe-6"
                        : ""
                    }
                  >
                    <PublicArticleCard
                      article={item}
                      layout="medium"
                      numeralStyle={numeralStyle}
                      className="border-b-0 py-0"
                    />
                  </div>
                ))}
              </div>
            ) : null}
          </section>

          {/* Section 2: Optional Curated Spotlight (Collection or Investigation) */}
          {data.spotlightCollection || data.spotlightInvestigation ? (
            <section
              aria-label="اختيارات غرفة التحرير"
              className="rounded-[var(--radius-container)] border border-border-hairline bg-surface-subtle p-6 md:p-8"
            >
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                {data.spotlightCollection ? (
                  <div
                    className={
                      data.spotlightInvestigation
                        ? "space-y-4 lg:col-span-6 lg:border-e lg:border-border-hairline lg:pe-8"
                        : "space-y-4 lg:col-span-12"
                    }
                  >
                    <div className="flex items-center gap-2 text-[length:var(--text-caption)] font-semibold text-accent-primary">
                      <FolderKanban
                        size={15}
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <span>ملف خاص</span>
                      <span className="text-ink-muted">
                        ·{" "}
                        {formatEditorialNumber(
                          data.spotlightCollection.itemCount,
                          numeralStyle
                        )}{" "}
                        مواد
                      </span>
                    </div>

                    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                      {data.spotlightCollection.coverImageUrl ? (
                        <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-[var(--radius-media)] border border-border-hairline bg-surface-canvas sm:w-44">
                          <Image
                            src={data.spotlightCollection.coverImageUrl}
                            alt={data.spotlightCollection.coverAltText}
                            fill
                            sizes="(max-width: 640px) 100vw, 176px"
                            loading="lazy"
                            decoding="async"
                            unoptimized={
                              !data.spotlightCollection.coverImageUrl.includes(
                                ".supabase.co/"
                              )
                            }
                            className="object-cover"
                          />
                        </div>
                      ) : null}

                      <div className="space-y-2.5">
                        <h2 className="font-article text-[length:var(--text-h2)] font-bold leading-[var(--leading-h2)] text-ink-primary">
                          <Link
                            href={`/collections/${data.spotlightCollection.slug}`}
                            className="transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                          >
                            {data.spotlightCollection.title}
                          </Link>
                        </h2>
                        {data.spotlightCollection.intro ? (
                          <p className="text-[length:var(--text-meta)] leading-[var(--leading-ui)] text-ink-secondary">
                            {data.spotlightCollection.intro}
                          </p>
                        ) : null}
                        <Link
                          href={`/collections/${data.spotlightCollection.slug}`}
                          className="inline-flex min-h-[36px] items-center gap-1.5 text-[length:var(--text-meta)] font-medium text-accent-primary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary-hover"
                        >
                          <span>قراءة مواد الملف</span>
                          <ArrowLeft
                            size={15}
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : null}

                {data.spotlightInvestigation ? (
                  <div
                    className={
                      data.spotlightCollection
                        ? "space-y-3 lg:col-span-6"
                        : "space-y-3 lg:col-span-12"
                    }
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Badge
                        variant="contentType"
                        articleType={data.spotlightInvestigation.type}
                      />
                      {data.spotlightInvestigation.kicker ? (
                        <span className="text-[length:var(--text-caption)] font-medium text-ink-secondary">
                          {data.spotlightInvestigation.kicker}
                        </span>
                      ) : null}
                    </div>

                    <h2 className="font-article text-[length:var(--text-h2)] font-bold leading-[var(--leading-h2)] text-ink-primary">
                      <Link
                        href={`/articles/${data.spotlightInvestigation.slug}`}
                        className="transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                      >
                        {data.spotlightInvestigation.title}
                      </Link>
                    </h2>

                    {data.spotlightInvestigation.excerpt ? (
                      <p className="text-[length:var(--text-meta)] leading-[var(--leading-ui)] text-ink-secondary">
                        {data.spotlightInvestigation.excerpt}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-4 pt-1 text-[length:var(--text-meta)]">
                      <Link
                        href={`/articles/${data.spotlightInvestigation.slug}`}
                        className="inline-flex min-h-[36px] items-center gap-1.5 font-medium text-accent-primary hover:text-accent-primary-hover"
                      >
                        <span>مطالعة التحقيق</span>
                        <ArrowLeft
                          size={15}
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      </Link>
                      <Link
                        href={getSectionUrlByType(
                          data.spotlightInvestigation.type
                        )}
                        className="text-ink-muted transition-colors duration-[var(--motion-fast)] hover:text-ink-primary"
                      >
                        قسم التحقيقات
                      </Link>
                    </div>
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}

          {/* Section 3: Chronological Calm Stream (Zero Duplicates) */}
          {data.stream.length > 0 ? (
            <section aria-labelledby="latest-stream-heading" className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-hairline pb-3">
                <h2
                  id="latest-stream-heading"
                  className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary"
                >
                  أحدث ما نُشر
                </h2>
                <Link
                  href="/archive"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-[length:var(--text-meta)] font-medium text-accent-primary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary-hover"
                >
                  <span>استكشف الأرشيف الكامل</span>
                  <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
                </Link>
              </div>

              <div className="max-w-4xl">
                {data.stream.map((article) => (
                  <PublicArticleCard
                    key={article.id}
                    article={article}
                    layout="list"
                    numeralStyle={numeralStyle}
                  />
                ))}
              </div>
            </section>
          ) : (
            <div className="flex justify-end border-t border-border-hairline pt-6">
              <Link
                href="/archive"
                className="inline-flex min-h-[44px] items-center gap-1.5 text-[length:var(--text-meta)] font-medium text-accent-primary hover:text-accent-primary-hover"
              >
                <span>استكشف الأرشيف الكامل</span>
                <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </div>
          )}
        </>
      )}

      {/* Section 4: Weekly Calm Newsletter */}
      <NewsletterForm />
    </div>
  );
}
