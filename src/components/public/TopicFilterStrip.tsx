import Link from "next/link";
import { cn } from "@/lib/cn";
import type { PublicTopicItem } from "@/lib/public/queries";

export interface TopicFilterStripProps {
  topics: PublicTopicItem[];
  activeSlug?: string;
  buildHref: (slug?: string) => string;
  allLabel?: string;
}

/**
 * Optional topic (angles) filter strip with >= 44px touch targets.
 */
export function TopicFilterStrip({
  topics,
  activeSlug = "",
  buildHref,
  allLabel = "كل الموضوعات",
}: TopicFilterStripProps) {
  if (topics.length === 0) return null;

  return (
    <div
      role="navigation"
      aria-label="تصفية حسب الموضوع"
      className="flex flex-wrap items-center gap-2 border-b border-border-hairline pb-5"
    >
      <Link
        href={buildHref(undefined)}
        aria-current={!activeSlug ? "page" : undefined}
        className={cn(
          "inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] border px-3.5 text-[length:var(--text-meta)] font-medium transition-colors duration-[var(--motion-fast)]",
          !activeSlug
            ? "border-accent-primary bg-surface-subtle text-accent-primary"
            : "border-border-control bg-surface-elevated text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
        )}
      >
        {allLabel}
      </Link>

      {topics.map((topic) => {
        const active = topic.slug === activeSlug;
        return (
          <Link
            key={topic.id}
            href={buildHref(topic.slug)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] border px-3.5 text-[length:var(--text-meta)] font-medium transition-colors duration-[var(--motion-fast)]",
              active
                ? "border-accent-primary bg-surface-subtle text-accent-primary"
                : "border-border-control bg-surface-elevated text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
            )}
          >
            {topic.name}
          </Link>
        );
      })}
    </div>
  );
}
