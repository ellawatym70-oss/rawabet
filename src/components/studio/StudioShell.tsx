"use client";

import { useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart2,
  ClipboardCheck,
  ExternalLink,
  FileText,
  FolderKanban,
  Home,
  Image as ImageIcon,
  LogOut,
  Menu,
  Settings,
  Users,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ToastProvider } from "@/components/ui/Toast";
import { signOutAction } from "@/lib/auth/actions";
import {
  canManageDemoContent,
  canManageTaxonomyAndCollections,
  canManageUsers,
  canPublishOrSchedule,
  canReviewFacts,
  canUploadMedia,
  canViewAnalytics,
  canViewTeam,
  ROLE_LABELS,
  type EditorialProfile,
} from "@/lib/auth/rbac";
import { cn } from "@/lib/cn";

interface StudioNavItem {
  href: string;
  label: string;
  Icon: typeof Home;
  visible: boolean;
}

function NavList({
  items,
  pathname,
  onNavigate,
}: {
  items: StudioNavItem[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="التنقل داخل غرفة التحرير" className="flex flex-col gap-1 p-3">
      {items
        .filter((item) => item.visible)
        .map((item) => {
          const Icon = item.Icon;
          const isActive =
            item.href === "/studio"
              ? pathname === "/studio"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex min-h-[44px] lg:min-h-[40px] items-center gap-3 rounded-[var(--radius-control)] border px-3 text-[length:var(--text-ui-studio)] font-medium transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)]",
                isActive
                  ? "border-border-hairline bg-surface-elevated text-ink-primary"
                  : "border-transparent text-ink-secondary hover:bg-surface-elevated/60 hover:text-ink-primary"
              )}
            >
              <Icon
                size={18}
                strokeWidth={isActive ? 1.75 : 1.5}
                className={cn(
                  "shrink-0",
                  isActive ? "text-accent-primary" : "text-ink-muted"
                )}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
    </nav>
  );
}

export function StudioShell({
  profile,
  children,
}: {
  profile: EditorialProfile;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: StudioNavItem[] = [
    { href: "/studio", label: "اليوم", Icon: Home, visible: true },
    { href: "/studio/articles", label: "المواد", Icon: FileText, visible: true },
    { href: "/studio/review", label: "قيد المراجعة", Icon: ClipboardCheck, visible: canPublishOrSchedule(profile) },
    {
      href: "/studio/media",
      label: "الوسائط",
      Icon: ImageIcon,
      visible: canUploadMedia(profile),
    },
    {
      href: "/studio/taxonomy",
      label: "التصنيفات والملفات",
      Icon: FolderKanban,
      visible: canManageTaxonomyAndCollections(profile),
    },
    {
      href: "/studio/team",
      label: "الفريق",
      Icon: Users,
      visible: canViewTeam(profile),
    },
    {
      href: "/studio/analytics",
      label: "التحليلات",
      Icon: BarChart2,
      visible: canViewAnalytics(profile),
    },
    {
      href: "/studio/settings",
      label: "الإعدادات",
      Icon: Settings,
      visible: canManageUsers(profile) || canManageDemoContent(profile),
    },
  ];

  const showSeparateReviewerBadge =
    profile.can_review_facts &&
    canReviewFacts(profile) &&
    profile.role === "writer";

  return (
    <ToastProvider>
      <div className="flex min-h-dvh flex-col bg-surface-canvas text-ink-primary lg:h-dvh lg:overflow-hidden">
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-30 shrink-0 border-b border-border-hairline bg-surface-elevated lg:static">
        <div
          className="flex w-full flex-wrap items-center justify-between gap-3 px-4 md:px-6"
          style={{ minHeight: "var(--nav-height)" }}
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="افتح القائمة التحريرية"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-control)] border border-border-control text-ink-primary transition-colors duration-[var(--motion-fast)] hover:bg-surface-subtle lg:hidden"
            >
              <Menu size={20} strokeWidth={1.5} aria-hidden="true" />
            </button>

            <Link
              href="/studio"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-control)] px-1"
              aria-label="لوحة تحرير روابط"
            >
              <BrandMark size={28} withWordmark />
              <span className="hidden text-[length:var(--text-caption)] font-medium text-ink-muted sm:inline">
                غرفة التحرير
              </span>
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 md:gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <span className="text-[length:var(--text-meta)] font-medium text-ink-primary">
                <bdi>{profile.full_name}</bdi>
              </span>
              <Badge variant="axis">{ROLE_LABELS[profile.role]}</Badge>
              {showSeparateReviewerBadge ? (
                <Badge variant="axis">مدقق حقائق</Badge>
              ) : null}
            </div>

            <Link
              href="/"
              className="inline-flex min-h-[44px] lg:min-h-[var(--control-height-studio)] items-center gap-1.5 rounded-[var(--radius-control)] border border-border-control px-3 text-[length:var(--text-meta)] font-medium text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:bg-surface-subtle hover:text-ink-primary"
            >
              <ExternalLink size={15} strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden sm:inline">الموقع العام</span>
            </Link>

            <ThemeToggle />

            <form action={signOutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="studio"
                className="min-h-[44px] lg:min-h-[var(--control-height-studio)]"
                icon={<LogOut size={16} strokeWidth={1.5} aria-hidden="true" />}
              >
                <span>خروج</span>
              </Button>
            </form>
          </div>
        </div>
      </header>

      {/* Main Studio Body: Right Sidebar (start in RTL) + Fluid Content */}
      <div className="flex min-h-0 flex-1">
        <aside
          aria-label="القائمة التحريرية الجانبية"
          className="hidden w-64 shrink-0 border-e border-border-hairline bg-surface-subtle lg:flex lg:flex-col lg:justify-between lg:overflow-y-auto"
        >
          <NavList items={navItems} pathname={pathname} />

          <div className="border-t border-border-hairline p-4 text-[length:var(--text-caption)] text-ink-muted">
            <p className="font-medium text-ink-secondary">وضع التشغيل الهادئ</p>
            <p className="mt-1">الصلاحيات مفروضة خادمياً عبر RLS.</p>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8 lg:overflow-y-auto">
          <div className="mx-auto w-full max-w-[var(--container-max)]">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile RTL Slide-Over Drawer (Radix Dialog) */}
      <Dialog.Root open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <Dialog.Portal>
          <Dialog.Overlay
            className="fixed inset-0 z-50 lg:hidden"
            style={{ background: "var(--backdrop-scrim)" }}
          />
          <Dialog.Content
            dir="rtl"
            lang="ar"
            aria-describedby={undefined}
            className="fixed inset-y-0 start-0 z-50 flex w-72 max-w-[85vw] flex-col border-e border-border-hairline bg-surface-subtle text-ink-primary shadow-[var(--shadow-floating)] lg:hidden"
          >
            <div className="flex items-center justify-between border-b border-border-hairline px-4 py-3">
              <Dialog.Title className="text-[length:var(--text-meta)] font-semibold text-ink-primary">
                القائمة التحريرية
              </Dialog.Title>
              <Dialog.Close asChild>
                <Button
                  variant="ghost"
                  size="public"
                  aria-label="إغلاق"
                  className="px-2.5"
                  icon={<X size={16} strokeWidth={1.5} aria-hidden="true" />}
                >
                  إغلاق
                </Button>
              </Dialog.Close>
            </div>

            <div className="border-b border-border-hairline px-4 py-3">
              <p className="text-[length:var(--text-meta)] font-medium text-ink-primary">
                <bdi>{profile.full_name}</bdi>
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <Badge variant="axis">{ROLE_LABELS[profile.role]}</Badge>
                {showSeparateReviewerBadge ? (
                  <Badge variant="axis">مدقق حقائق</Badge>
                ) : null}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              <NavList
                items={navItems}
                pathname={pathname}
                onNavigate={() => setMobileMenuOpen(false)}
              />
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      </div>
    </ToastProvider>
  );
}
