"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { BrandMark } from "@/components/brand/BrandMark";
import { StudioShell } from "@/components/studio/StudioShell";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button } from "@/components/ui/Button";
import { LoadingLayout } from "@/components/ui/LoadingLayout";
import { BrowserData } from "@/components/ui/BrowserData";
import { StateNotice } from "@/components/ui/StateNotice";
import { signOutAction } from "@/lib/auth/actions";
import type { EditorialProfile } from "@/lib/auth/rbac";
import { initializeStudioTabTransport } from "@/lib/auth/studio-tab-browser";
import { studioTabSessionKey } from "@/lib/auth/studio-tab-session";

const EditorialProfileContext = createContext<EditorialProfile | null>(null);
export const useStudioProfile = () => useContext(EditorialProfileContext);

export function StudioLoadingFallback() {
  return (
    <div className="min-h-dvh bg-surface-canvas">
      <header className="flex min-h-[var(--nav-height)] items-center gap-[var(--space-3)] border-b border-border-hairline px-[var(--space-4)]">
        <BrandMark size={28} withWordmark decorative />
        <span className="text-[length:var(--text-meta)] text-ink-secondary">غرفة التحرير</span>
      </header>
      <div className="flex">
        <div aria-hidden="true" className="hidden min-h-dvh w-64 shrink-0 border-e border-border-hairline bg-surface-subtle lg:block" />
        <main className="min-w-0 flex-1 p-[var(--space-6)]">
          <LoadingLayout label="جاري التحقق من الجلسة التحريرية…" />
        </main>
      </div>
    </div>
  );
}

export function StudioSessionGate({ children, firebaseEnabled = false }: { children: ReactNode; firebaseEnabled?: boolean }) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const nextPath = query ? `${pathname}?${query}` : pathname;
  const [ready, setReady] = useState(!firebaseEnabled);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (!firebaseEnabled) return;
    let mounted = true;
    void initializeStudioTabTransport().then(() => { if (mounted) setReady(true); });
    const interval = window.setInterval(async () => {
      if (!sessionStorage.getItem(studioTabSessionKey)) return;
      const response = await fetch("/api/studio/session", { cache: "no-store" }).catch(() => null);
      if (mounted && response?.status === 401) setLocked(true);
    }, 15000);
    let lastSignal = 0;
    async function sendActivity(event: Event) {
      if (!event.isTrusted || document.visibilityState !== "visible" || Date.now() - lastSignal < 15000 ||
          !sessionStorage.getItem(studioTabSessionKey)) return;
      lastSignal = Date.now();
      const response = await fetch("/api/studio/session/activity", { method: "POST", cache: "no-store" }).catch(() => null);
      if (mounted && response?.status === 401) setLocked(true);
    }
    window.addEventListener("keydown", sendActivity);
    window.addEventListener("pointerdown", sendActivity);
    window.addEventListener("wheel", sendActivity, { passive: true });
    return () => {
      mounted = false;
      window.clearInterval(interval);
      window.removeEventListener("keydown", sendActivity);
      window.removeEventListener("pointerdown", sendActivity);
      window.removeEventListener("wheel", sendActivity);
    };
  }, [firebaseEnabled]);

  if (!ready) return <StudioLoadingFallback />;
  if (locked) return <StateNotice variant="error" title="انتهت جلسة الدخول" description="سجّل دخولك لاستكمال العمل."
    actionLabel="تسجيل الدخول" actionHref={`/login?next=${encodeURIComponent(nextPath)}`} />;

  return (
    <BrowserData<{ profile: EditorialProfile }>
      url="/api/studio/session"
      loading={<StudioLoadingFallback />}
      loginHref={`/login?next=${encodeURIComponent(nextPath)}`}
      refreshOnFocus
      keepDataOnNetworkError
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

  return <EditorialProfileContext.Provider value={profile}><StudioShell profile={profile}>{children}</StudioShell></EditorialProfileContext.Provider>;
}
