import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="مسار التصفح" className="mb-6">
      <ol className="flex flex-wrap items-center gap-1.5 text-[length:var(--text-meta)] text-ink-secondary">
        <li>
          <Link
            href="/"
            className="inline-flex min-h-[36px] items-center rounded-[var(--radius-control)] px-1 transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
          >
            الرئيسية
          </Link>
        </li>
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={`${item.label}-${idx}`} className="inline-flex items-center gap-1.5">
              <ChevronLeft
                size={15}
                strokeWidth={1.5}
                className="text-ink-muted"
                aria-hidden="true"
              />
              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className="inline-flex min-h-[36px] items-center rounded-[var(--radius-control)] px-1 transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className="font-medium text-ink-primary"
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
