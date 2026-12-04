"use client";

import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, Search, X } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { cn } from "@/lib/cn";
import type { NumeralStyle, PublicNavItem } from "@/lib/format/arabic";
import { SavedNavLink } from "./SavedNavLink";

export interface PublicHeaderClientProps {
  primaryItems: PublicNavItem[];
  overflowItems: PublicNavItem[];
  siteNameAr: string;
  numeralStyle: NumeralStyle;
}

export function PublicHeaderClient({
  primaryItems,
  overflowItems,
  siteNameAr,
  numeralStyle,
}: PublicHeaderClientProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const moreContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!moreOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        moreContainerRef.current &&
        !moreContainerRef.current.contains(event.target as Node)
      ) {
        setMoreOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMoreOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [moreOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => {
      if (desktop.matches) setMobileOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [mobileOpen]);

  const isNavItemActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const hasActiveOverflow = overflowItems.some((item) =>
    isNavItemActive(item.href)
  );

  return (
    <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
    <header className="sticky top-0 z-30 border-b-[length:var(--nav-divider-width)] border-border-strong bg-surface-canvas">
      <div
        className="mx-auto flex w-full items-center justify-between gap-2 px-3 sm:px-4"
        style={{
          maxWidth: "var(--container-wide)",
          minHeight: "var(--nav-height)",
        }}
      >
        {/* Start: Mobile Menu Toggle + Orthogonally Locked BrandMark */}
        <div className="flex min-w-0 items-center gap-1 sm:gap-2">
          <Dialog.Trigger asChild>
            <button
              type="button"
              aria-label="فتح قائمة الأقسام"
              className="inline-flex min-h-[var(--touch-target-min)] min-w-[var(--touch-target-min)] shrink-0 items-center justify-center rounded-[var(--radius-control)] text-ink-primary transition-colors duration-[var(--motion-fast)] hover:bg-surface-subtle lg:hidden"
            >
              <Menu size={20} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </Dialog.Trigger>

          <Link
            href="/"
            aria-label={`${siteNameAr} — الصفحة الرئيسية`}
            className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] px-0.5 sm:px-1"
          >
            <BrandMark size={28} withWordmark interactive />
          </Link>
        </div>

        {/* Center: Fixed + Active Dynamic Journalistic Sections (Desktop) */}
        <nav
          aria-label="التنقل الرئيسي بين أقسام المنصة"
          className="hidden items-center gap-1 lg:flex"
        >
          {primaryItems.map((item) => {
            const active = isNavItemActive(item.href);
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] px-3 text-[length:var(--text-meta)] font-medium whitespace-nowrap transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)]",
                  active
                    ? "text-accent-primary font-semibold"
                    : "text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                )}
              >
                {item.label}
              </Link>
            );
          })}

          {overflowItems.length > 0 ? (
            <div ref={moreContainerRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((prev) => !prev)}
                className={cn(
                  "inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-control)] px-3 text-[length:var(--text-meta)] font-medium transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)]",
                  hasActiveOverflow || moreOpen
                    ? "bg-surface-subtle text-accent-primary"
                    : "text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                )}
              >
                <span>المزيد</span>
                <ChevronDown
                  size={15}
                  strokeWidth={1.5}
                  aria-hidden="true"
                  className={cn(
                    "transition-transform duration-[var(--motion-fast)]",
                    moreOpen && "rotate-180"
                  )}
                />
              </button>

              {moreOpen ? (
                <div
                  role="menu"
                  aria-label="أقسام إضافية نشطة"
                  className="absolute start-0 top-full z-40 mt-1.5 min-w-[180px] rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-1.5 shadow-[var(--shadow-floating)]"
                >
                  {overflowItems.map((item) => {
                    const active = isNavItemActive(item.href);
                    return (
                      <Link
                        key={item.key}
                        href={item.href}
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className={cn(
                          "flex min-h-[44px] items-center rounded-[var(--radius-control)] px-3 text-[length:var(--text-meta)] font-medium transition-colors duration-[var(--motion-fast)]",
                          active
                            ? "bg-surface-subtle text-accent-primary"
                            : "text-ink-primary hover:bg-surface-subtle"
                        )}
                      >
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : null}
        </nav>

        {/* End: Search, Saved Reading List, Theme Toggle */}
        <div className="flex shrink-0 items-center gap-1 whitespace-nowrap sm:gap-2">
          <Link
            href="/search"
            aria-label="البحث في الأرشيف"
            aria-current={pathname === "/search" ? "page" : undefined}
            className={cn(
              "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-control)] transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)]",
              pathname === "/search"
                ? "bg-surface-subtle text-accent-primary"
                : "text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
            )}
          >
            <Search size={19} strokeWidth={1.5} aria-hidden="true" />
          </Link>

          <SavedNavLink
            numeralStyle={numeralStyle}
            active={pathname === "/saved"}
          />

          <div className="hidden lg:block">
            <ThemeToggle />
          </div>
        </div>
      </div>

      {/* RTL Focus-Trapped Mobile Drawer */}
        <Dialog.Portal>
          <Dialog.Overlay
            className="fixed inset-0 z-50 lg:hidden"
            style={{ background: "var(--backdrop-scrim)" }}
          />
          <Dialog.Content
            dir="rtl"
            lang="ar"
            aria-describedby={undefined}
            className="fixed inset-y-0 start-0 z-50 flex w-72 max-w-[85vw] flex-col border-e border-border-hairline bg-surface-canvas text-ink-primary shadow-[var(--shadow-floating)] lg:hidden"
          >
            <div className="flex items-center justify-between border-b border-border-hairline px-4 py-3">
              <Dialog.Title className="text-[length:var(--text-meta)] font-semibold text-ink-primary">
                أقسام {siteNameAr}
              </Dialog.Title>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="إغلاق القائمة"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-control)] text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                >
                  <X size={18} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </Dialog.Close>
            </div>

            <nav
              aria-label="قائمة الأقسام للهاتف"
              className="min-h-0 flex-1 space-y-1 overflow-y-auto p-4"
            >
              {[...primaryItems, ...overflowItems].map((item) => {
                const active = isNavItemActive(item.href);
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex min-h-[44px] items-center rounded-[var(--radius-control)] px-3 text-[length:var(--text-ui)] font-medium transition-colors duration-[var(--motion-fast)]",
                      active
                        ? "bg-surface-subtle text-accent-primary font-semibold"
                        : "text-ink-primary hover:bg-surface-subtle"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}

              <div className="my-3 border-t border-border-hairline pt-3 space-y-1">
                <Link
                  href="/archive"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center rounded-[var(--radius-control)] px-3 text-[length:var(--text-meta)] text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                >
                  الأرشيف الكامل
                </Link>
                <Link
                  href="/authors"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center rounded-[var(--radius-control)] px-3 text-[length:var(--text-meta)] text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                >
                  الكتّاب والفريق
                </Link>
                <Link
                  href="/saved"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center rounded-[var(--radius-control)] px-3 text-[length:var(--text-meta)] text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                >
                  قائمة القراءة لاحقاً
                </Link>
                <Link
                  href="/about"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center rounded-[var(--radius-control)] px-3 text-[length:var(--text-meta)] text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                >
                  من نحن
                </Link>
              </div>
            </nav>
            <div className="shrink-0 border-t border-border-hairline p-[var(--space-4)]">
              <ThemeToggle placement="drawer" />
            </div>
          </Dialog.Content>
        </Dialog.Portal>
    </header>
    </Dialog.Root>
  );
}
