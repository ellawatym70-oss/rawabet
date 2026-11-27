"use client";

import { useSyncExternalStore } from "react";
import { Bookmark } from "lucide-react";
import type { EditorialArticleType } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import {
  getBookmarksServerSnapshot,
  getBookmarksSnapshot,
  isArticleBookmarked,
  subscribeBookmarks,
  toggleBookmarkItem,
} from "@/lib/public/bookmarks";

export interface BookmarkButtonProps {
  slug: string;
  title: string;
  type: EditorialArticleType;
  kicker?: string;
  readingTimeMin: number;
  showLabel?: boolean;
  className?: string;
}

/**
 * Privacy-first local bookmark toggle (stores strictly in browser localStorage).
 */
export function BookmarkButton({
  slug,
  title,
  type,
  kicker = "",
  readingTimeMin,
  showLabel = false,
  className,
}: BookmarkButtonProps) {
  const savedItems = useSyncExternalStore(
    subscribeBookmarks,
    getBookmarksSnapshot,
    getBookmarksServerSnapshot
  );
  const saved = isArticleBookmarked(savedItems, slug);
  const label = saved ? "إزالة من قائمة القراءة" : "حفظ للقراءة لاحقاً";

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleBookmarkItem({ slug, title, type, kicker, readingTimeMin });
      }}
      className={cn(
        "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[var(--radius-control)] border transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)]",
        showLabel ? "px-3.5 text-[length:var(--text-meta)] font-medium" : "min-w-[44px]",
        saved
          ? "border-accent-primary/40 bg-surface-subtle text-accent-primary hover:bg-surface-elevated"
          : "border-transparent bg-transparent text-ink-muted hover:border-border-control hover:bg-surface-subtle hover:text-ink-primary",
        className
      )}
    >
      <Bookmark
        size={17}
        strokeWidth={saved ? 1.75 : 1.5}
        fill={saved ? "currentColor" : "none"}
        aria-hidden="true"
      />
      {showLabel ? <span>{saved ? "محفوظة للقراءة" : "حفظ للقراءة"}</span> : null}
    </button>
  );
}
