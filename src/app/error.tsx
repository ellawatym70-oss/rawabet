"use client";

import { useEffect } from "react";
import Link from "next/link";
import { BrandMark } from "@/components/brand/BrandMark";

export default function ErrorBoundary({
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
    <main className="flex flex-1 items-center justify-center px-4 py-16">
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
          تعذّر عرض هذه الصفحة
        </h1>

        <p
          className="mt-4 text-ink-secondary"
          style={{
            fontSize: "var(--text-ui)",
            lineHeight: "var(--leading-ui)",
          }}
        >
          حدث خلل غير متوقع أثناء التحميل. يمكنك المحاولة مرة أخرى أو العودة إلى
          الرئيسية.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] bg-accent-primary px-5 font-medium text-ink-on-accent transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:bg-accent-primary-hover"
            style={{ fontSize: "var(--text-meta)" }}
          >
            أعد المحاولة
          </button>

          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] border border-border-control px-4 font-medium text-ink-primary transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:bg-surface-subtle"
            style={{ fontSize: "var(--text-meta)" }}
          >
            عُد إلى الرئيسية
          </Link>
        </div>
      </div>
    </main>
  );
}
