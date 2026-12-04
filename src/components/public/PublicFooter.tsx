"use client";

import Link from "next/link";
import { BrandMark } from "@/components/brand/BrandMark";
import { FIXED_NAV_SECTIONS } from "@/lib/format/arabic";
import { usePublicChrome } from "./PublicChrome";

function PublicFooterFallback() {
  return (
    <footer className="mt-16 border-t-2 border-[var(--border-strong)] bg-surface-subtle">
      <div
        className="mx-auto w-full px-4 py-12 md:py-16"
        style={{ maxWidth: "var(--container-wide)" }}
      >
        <BrandMark size={34} withWordmark decorative />
      </div>
    </footer>
  );
}

export function PublicFooter() {
  const chrome = usePublicChrome();
  if (!chrome) return <PublicFooterFallback />;
  const { nav, settings } = chrome;

  const activeDynamicSections = [...nav.primaryItems, ...nav.overflowItems].filter(
    (item) => item.kind === "dynamic"
  );

  return (
    <footer className="mt-16 border-t-2 border-[var(--border-strong)] bg-surface-subtle">
      <div
        className="mx-auto w-full px-4 py-12 md:py-16"
        style={{ maxWidth: "var(--container-wide)" }}
      >
        {/* Mindful Stop-Sign Editorial Seal */}
        <div className="mb-10 flex flex-col items-start justify-between gap-6 border-b border-border-hairline pb-10 md:flex-row md:items-center">
          <div className="flex items-start gap-4">
            <BrandMark size={34} decorative />
            <div className="space-y-1">
              <p className="font-article text-[length:var(--text-h3)] font-bold text-ink-primary">
                {settings.siteNameAr} — {settings.taglineAr}
              </p>
              <p className="max-w-xl text-[length:var(--text-meta)] leading-[var(--leading-meta)] text-ink-secondary">
                وصلت إلى نهاية هذه الصفحة. يمكنك استكشاف الأرشيف، أو إغلاق الشاشة وأخذ استراحة حقيقية.
              </p>
            </div>
          </div>

          <Link
            href="/archive"
            className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] border border-border-control bg-surface-canvas px-4 text-[length:var(--text-meta)] font-medium text-ink-primary transition-colors duration-[var(--motion-fast)] hover:bg-surface-elevated"
          >
            تصفّح الأرشيف الكامل
          </Link>
        </div>

        {/* Max 3 Clean Columns */}
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-3">
          {/* Col 1: Sections (Fixed + Active Dynamic) */}
          <div className="space-y-3">
            <h2 className="text-[length:var(--text-meta)] font-semibold text-ink-primary">
              الأقسام
            </h2>
            <ul className="space-y-2 text-[length:var(--text-meta)]">
              {FIXED_NAV_SECTIONS.map((sec) => (
                <li key={sec.urlSlug}>
                  <Link
                    href={sec.href}
                    className="inline-flex min-h-[32px] items-center text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                  >
                    {sec.label}
                  </Link>
                </li>
              ))}
              {activeDynamicSections.map((sec) => (
                <li key={sec.key}>
                  <Link
                    href={sec.href}
                    className="inline-flex min-h-[32px] items-center text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                  >
                    {sec.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 2: Discovery */}
          <div className="space-y-3">
            <h2 className="text-[length:var(--text-meta)] font-semibold text-ink-primary">
              استكشاف
            </h2>
            <ul className="space-y-2 text-[length:var(--text-meta)]">
              <li>
                <Link
                  href="/archive"
                  className="inline-flex min-h-[32px] items-center text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                >
                  الأرشيف الكامل
                </Link>
              </li>
              <li>
                <Link
                  href="/authors"
                  className="inline-flex min-h-[32px] items-center text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                >
                  الكتّاب
                </Link>
              </li>
              <li>
                <Link
                  href="/search"
                  className="inline-flex min-h-[32px] items-center text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                >
                  البحث
                </Link>
              </li>
              <li>
                <Link
                  href="/saved"
                  className="inline-flex min-h-[32px] items-center text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                >
                  قائمة القراءة لاحقاً
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: About Rawabet */}
          <div className="space-y-3">
            <h2 className="text-[length:var(--text-meta)] font-semibold text-ink-primary">
              عن روابط
            </h2>
            <ul className="space-y-2 text-[length:var(--text-meta)]">
              <li>
                <Link
                  href="/about"
                  className="inline-flex min-h-[32px] items-center text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                >
                  من نحن
                </Link>
              </li>
              <li>
                <Link
                  href="/editorial-policy"
                  className="inline-flex min-h-[32px] items-center text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                >
                  السياسة التحريرية والمصادر
                </Link>
              </li>
              <li>
                <Link
                  href="/contact"
                  className="inline-flex min-h-[32px] items-center text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                >
                  اتصل بنا
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border-hairline pt-6 text-[length:var(--text-caption)] text-ink-muted">
          <p>{settings.siteNameAr} — صحافة عربية هادئة وموثقة حول الانتباه الإنساني.</p>
          <p>بلا تتبع تجاري · بلا تمرير لا نهائي</p>
        </div>
      </div>
    </footer>
  );
}
