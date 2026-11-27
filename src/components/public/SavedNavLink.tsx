"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { Bookmark } from "lucide-react";
import { cn } from "@/lib/cn";
import {
  formatEditorialNumber,
  type NumeralStyle,
} from "@/lib/format/arabic";
import {
  getBookmarksServerSnapshot,
  getBookmarksSnapshot,
  subscribeBookmarks,
} from "@/lib/public/bookmarks";

export function SavedNavLink({
  numeralStyle = "arabic_indic",
  active = false,
}: {
  numeralStyle?: NumeralStyle;
  active?: boolean;
}) {
  const items = useSyncExternalStore(
    subscribeBookmarks,
    getBookmarksSnapshot,
    getBookmarksServerSnapshot
  );
  const count = items.length;

  return (
    <Link
      href="/saved"
      aria-label={
        count > 0
          ? `قائمة القراءة لاحقاً (${count})`
          : "قائمة القراءة لاحقاً"
      }
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-[var(--radius-control)] px-1.5 sm:gap-1.5 sm:px-2.5 text-[length:var(--text-caption)] font-medium transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)]",
        active
          ? "bg-surface-subtle text-accent-primary"
          : "text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
      )}
    >
      <Bookmark
        size={18}
        strokeWidth={active || count > 0 ? 1.75 : 1.5}
        aria-hidden="true"
      />
      {count > 0 ? (
        <span className="text-accent-primary [font-variant-numeric:tabular-nums]">
          {formatEditorialNumber(count, numeralStyle)}
        </span>
      ) : null}
    </Link>
  );
}
