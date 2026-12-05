"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

type BrowserNavigation = EventTarget & { canGoBack: boolean; canGoForward: boolean };

function browserNavigation() {
  return (window as Window & { navigation?: BrowserNavigation }).navigation;
}

function historySnapshot() {
  const nav = browserNavigation();
  if (!nav) return window.history.length > 1 ? 3 : 0;
  return (nav.canGoBack ? 1 : 0) + (nav.canGoForward ? 2 : 0);
}

function subscribe(listener: () => void) {
  const nav = browserNavigation();
  nav?.addEventListener("currententrychange", listener);
  window.addEventListener("popstate", listener);
  window.addEventListener("pageshow", listener);
  return () => {
    nav?.removeEventListener("currententrychange", listener);
    window.removeEventListener("popstate", listener);
    window.removeEventListener("pageshow", listener);
  };
}

const arrowClasses = "min-h-[var(--control-height-public)] min-w-[var(--control-height-public)] px-[var(--space-2)]";

export function PublicHistoryControls() {
  const pathname = usePathname();
  const state = useSyncExternalStore(subscribe, historySnapshot, () => 0);
  const canGoBack = (state & 1) !== 0;
  const canGoForward = (state & 2) !== 0;
  if (pathname === "/" && !canGoBack && !canGoForward) return null;

  return (
    <nav aria-label="سجل التصفح" className={cn(
      "rawabet-history-controls mx-auto flex w-full gap-[var(--space-1)] px-[var(--space-4)] pt-[var(--space-2)] md:px-[var(--space-6)]",
      pathname.startsWith("/articles/") ? "max-w-[var(--measure-article-max)] md:px-0" : "max-w-[var(--container-max)]"
    )}>
      {canGoBack ? (
        <Button variant="ghost" size="studio" className={arrowClasses} aria-label="الصفحة السابقة" title="الصفحة السابقة"
          onClick={() => window.history.back()} icon={<ArrowRight size={18} aria-hidden="true" />} />
      ) : (
        <Link href="/" aria-label="العودة للرئيسية" title="العودة للرئيسية"
          className={`${arrowClasses} inline-grid place-items-center rounded-[var(--radius-control)] text-ink-secondary hover:bg-surface-subtle`}>
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      )}
      <Button variant="ghost" size="studio" className={arrowClasses} aria-label="الصفحة التالية" title="الصفحة التالية"
        disabled={!canGoForward} onClick={() => window.history.forward()} icon={<ArrowLeft size={18} aria-hidden="true" />} />
    </nav>
  );
}
