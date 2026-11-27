import Link from "next/link";
import { BrandMark } from "@/components/brand/BrandMark";

export default function NotFound() {
  return (
    <div
      className="mx-auto flex min-h-[60dvh] w-full flex-col items-center justify-center px-4 py-16 text-center md:px-6"
      style={{ maxWidth: "var(--container-max)" }}
    >
      <div className="max-w-md space-y-5">
        <div className="flex justify-center">
          <BrandMark size={48} decorative />
        </div>

        <div className="space-y-2">
          <h1 className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary">
            هذه الصفحة غير موجودة
          </h1>
          <p className="text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
            عُد إلى الرئيسية أو ابحث في الأرشيف عن المادة أو الموضوع الذي تقصده.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="inline-flex min-h-[var(--control-height-public)] items-center justify-center rounded-[var(--radius-control)] bg-accent-primary px-5 text-[length:var(--text-meta)] font-medium text-ink-on-accent transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:bg-accent-primary-hover"
          >
            العودة إلى الرئيسية
          </Link>
          <Link
            href="/search"
            className="inline-flex min-h-[var(--control-height-public)] items-center justify-center rounded-[var(--radius-control)] border border-border-control bg-surface-elevated px-5 text-[length:var(--text-meta)] font-medium text-ink-primary transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:bg-surface-subtle"
          >
            البحث في الأرشيف
          </Link>
        </div>
      </div>
    </div>
  );
}
