"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, FolderKanban } from "lucide-react";
import { EditorialFeedLayout } from "@/components/public/EditorialFeedLayout";
import { NewsletterForm } from "@/components/public/NewsletterForm";
import { StateNotice } from "@/components/ui/StateNotice";
import { formatEditorialNumber } from "@/lib/format/arabic";
import type { PublicViewData } from "@/lib/public/view-loaders";
import { PublicView } from "./PublicView";

export function FrontpageView() {
  return (
    <PublicView view="frontpage">
      {(data) => <FrontpageContent {...data} />}
    </PublicView>
  );
}

function FrontpageContent({ data, settings }: PublicViewData<"frontpage">) {
  const numeralStyle = settings.numeralStyle.article;

  if (!data.hasPublishedContent || data.railArticles.length === 0) {
    return (
      <div
        className="mx-auto w-full space-y-12 px-4 py-8 lg:px-6 md:py-12"
        style={{ maxWidth: "var(--container-wide)" }}
      >
        <h1 className="sr-only">
          {settings.siteNameAr} — {settings.taglineAr}
        </h1>

        <section
          aria-label="الإصدار الأول قيد الإعداد"
          className="space-y-8 py-4"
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
              headingAs="h2"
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

        <NewsletterForm />
      </div>
    );
  }

  return (
    <>
      <h1 className="sr-only">
        {settings.siteNameAr} — {settings.taglineAr}
      </h1>

      <EditorialFeedLayout
        railTitle="فهرس المواضيع"
        railItems={data.railArticles}
        feedArticles={data.railArticles}
        numeralStyle={numeralStyle}
        emphasizeLead
        showRailTypeBadge
        footerSlot={
          <div className="space-y-10 pt-2">
            {data.spotlightCollection ? (
              <section
                aria-label="ملف تحريري خاص"
                className="border-t-2 border-[var(--border-strong)] bg-surface-subtle p-6 md:p-8"
              >
                <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    {data.spotlightCollection.coverImageUrl ? (
                      <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-[var(--radius-media)] border border-border-hairline bg-surface-canvas sm:w-48">
                        <Image
                          src={data.spotlightCollection.coverImageUrl}
                          alt={data.spotlightCollection.coverAltText}
                          fill
                          sizes="(max-width: 640px) 100vw, 192px"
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

                    <div className="space-y-2">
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

                      <h2 className="font-article text-[length:var(--text-h2)] font-bold leading-[var(--leading-h2)] text-ink-primary">
                        <Link
                          href={`/collections/${encodeURIComponent(
                            data.spotlightCollection.slug
                          )}`}
                          className="transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                        >
                          {data.spotlightCollection.title}
                        </Link>
                      </h2>

                      {data.spotlightCollection.intro ? (
                        <p className="max-w-2xl text-[length:var(--text-meta)] leading-[var(--leading-ui)] text-ink-secondary">
                          {data.spotlightCollection.intro}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <Link
                    href={`/collections/${encodeURIComponent(
                      data.spotlightCollection.slug
                    )}`}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] border border-border-control bg-surface-elevated px-4 text-[length:var(--text-meta)] font-semibold text-ink-primary transition-colors duration-[var(--motion-fast)] hover:bg-surface-canvas hover:text-accent-primary"
                  >
                    <span>قراءة مواد الملف</span>
                    <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
                  </Link>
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

            <NewsletterForm />
          </div>
        }
      />
    </>
  );
}
