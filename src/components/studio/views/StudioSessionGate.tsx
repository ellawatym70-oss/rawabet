"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { BrandMark } from "@/components/brand/BrandMark";
import { StudioShell } from "@/components/studio/StudioShell";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button } from "@/components/ui/Button";
import { BrowserData } from "@/components/ui/BrowserData";
import { StateNotice } from "@/components/ui/StateNotice";
import { signOutAction } from "@/lib/auth/actions";
import type { EditorialProfile } from "@/lib/auth/rbac";

export function StudioLoadingFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-canvas px-4 text-[length:var(--text-meta)] text-ink-muted">
      جاري التحقق من الجلسة التحريرية…
    </div>
  );
}

export function StudioSessionGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const nextPath = query ? `${pathname}?${query}` : pathname;

  return (
    <BrowserData<{ profile: EditorialProfile }>
      url="/api/studio/session"
      loading={<StudioLoadingFallback />}
      loginHref={`/login?next=${encodeURIComponent(nextPath)}`}
      refreshOnFocus
    >
      {({ profile }) => <StudioSessionContent key={profile.id} profile={profile}>{children}</StudioSessionContent>}
    </BrowserData>
  );
}

function StudioSessionContent({ profile, children }: { profile: EditorialProfile; children: ReactNode }) {
  if (!profile.is_active) {
    return (
      <div className="flex min-h-dvh flex-col bg-surface-canvas text-ink-primary">
        <header className="border-b border-border-hairline bg-surface-canvas">
          <div
            className="mx-auto flex w-full items-center justify-between px-4 md:px-6"
            style={{
              maxWidth: "var(--container-max)",
              minHeight: "var(--nav-height)",
            }}
          >
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] px-1"
              aria-label="روابط — الصفحة الرئيسية"
            >
              <BrandMark size={28} withWordmark />
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-4 py-12">
          <div className="w-full max-w-lg space-y-5">
            <StateNotice
              variant="empty"
              title="حسابك بانتظار التفعيل"
              description="تم تسجيل دخولك بنجاح، لكن حسابك غير مفعّل بعد في غرفة تحرير روابط. تواصل مع مدير النظام لتفعيل الصلاحيات."
              actionLabel="العودة إلى الموقع العام"
              actionHref="/"
            />

            <form action={signOutAction} className="flex justify-center">
              <Button type="submit" variant="ghost" size="public">
                تسجيل الخروج
              </Button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  return <StudioShell profile={profile}>{children}</StudioShell>;
}
