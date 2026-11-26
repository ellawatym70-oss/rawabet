"use client";

import { useEffect } from "react";
import { BrandMark } from "@/components/brand/BrandMark";
import "./globals.css";

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-dvh flex items-center justify-center bg-surface-canvas px-4 py-16 text-ink-primary font-sans">
        <div
          className="w-full text-start"
          style={{ maxWidth: "var(--measure-article-max)" }}
        >
          <BrandMark size={48} />

          <h1
            className="mt-6 font-bold text-ink-primary"
            style={{
              fontSize: "var(--text-h1)",
              lineHeight: "var(--leading-h1)",
            }}
          >
            تعذّر تحميل التطبيق
          </h1>

          <p
            className="mt-4 text-ink-secondary"
            style={{
              fontSize: "var(--text-ui)",
              lineHeight: "var(--leading-ui)",
            }}
          >
            واجه التطبيق عطلاً عاماً. أعد المحاولة الآن لاستعادة الصفحة.
          </p>

          <div className="mt-8">
            <button
              type="button"
              onClick={() => retry()}
              className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] bg-accent-primary px-5 font-medium text-ink-on-accent transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:bg-accent-primary-hover"
              style={{ fontSize: "var(--text-meta)" }}
            >
              أعد المحاولة
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
