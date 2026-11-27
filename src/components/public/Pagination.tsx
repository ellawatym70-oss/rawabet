import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import {
  formatEditorialNumber,
  type NumeralStyle,
} from "@/lib/format/arabic";

export interface PaginationProps {
  basePath: string;
  currentPage: number;
  totalPages: number;
  searchParams?: Record<string, string | undefined>;
  numeralStyle?: NumeralStyle;
  className?: string;
}

function buildPageHref(
  basePath: string,
  page: number,
  extraParams?: Record<string, string | undefined>
): string {
  const params = new URLSearchParams();
  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) {
      if (v && v.trim().length > 0 && k !== "page") {
        params.set(k, v);
      }
    }
  }
  if (page > 1) {
    params.set("page", String(page));
  }
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/**
 * Explicit accessible pagination (`>= 44px` touch targets, zero infinite scroll).
 */
export function Pagination({
  basePath,
  currentPage,
  totalPages,
  searchParams,
  numeralStyle = "arabic_indic",
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages: number[] = [];
  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, currentPage + 2);
  for (let i = start; i <= end; i++) {
    pages.push(i);
  }

  return (
    <nav
      aria-label="ترقيم الصفحات"
      className={cn(
        "mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border-hairline pt-6",
        className
      )}
    >
      <p className="text-[length:var(--text-meta)] text-ink-secondary">
        صفحة {formatEditorialNumber(currentPage, numeralStyle)} من{" "}
        {formatEditorialNumber(totalPages, numeralStyle)}
      </p>

      <div className="flex flex-wrap items-center gap-1.5">
        {currentPage > 1 ? (
          <Link
            href={buildPageHref(basePath, currentPage - 1, searchParams)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-control)] border border-border-control bg-surface-elevated px-3.5 text-[length:var(--text-meta)] font-medium text-ink-primary transition-colors duration-[var(--motion-fast)] hover:bg-surface-subtle"
          >
            <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>السابق</span>
          </Link>
        ) : null}

        {pages.map((p) => {
          const isCurrent = p === currentPage;
          return (
            <Link
              key={p}
              href={buildPageHref(basePath, p, searchParams)}
              aria-current={isCurrent ? "page" : undefined}
              className={cn(
                "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-control)] border px-3 text-[length:var(--text-meta)] font-medium transition-colors duration-[var(--motion-fast)]",
                isCurrent
                  ? "border-accent-primary bg-accent-primary text-ink-on-accent"
                  : "border-border-control bg-surface-elevated text-ink-primary hover:bg-surface-subtle"
              )}
            >
              {formatEditorialNumber(p, numeralStyle)}
            </Link>
          );
        })}

        {currentPage < totalPages ? (
          <Link
            href={buildPageHref(basePath, currentPage + 1, searchParams)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-control)] border border-border-control bg-surface-elevated px-3.5 text-[length:var(--text-meta)] font-medium text-ink-primary transition-colors duration-[var(--motion-fast)] hover:bg-surface-subtle"
          >
            <span>التالي</span>
            <ChevronLeft size={16} strokeWidth={1.5} aria-hidden="true" />
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
