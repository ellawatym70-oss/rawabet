import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/brand/BrandMark";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { safeRedirectPath } from "@/lib/auth/rbac";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "دخول فريق التحرير",
  description: "بوابة الدخول المخصصة لفريق تحرير منصة روابط.",
  robots: {
    index: false,
    follow: false,
  },
};

async function LoginFormContainer({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ next?: string }>;
}) {
  const params = await searchParamsPromise;
  const candidate = safeRedirectPath(params.next, "/studio");
  const nextPath = candidate === "/login" ? "/studio" : candidate;

  return <LoginForm nextPath={nextPath} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  return (
    <>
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
            <BrandMark size={30} withWordmark interactive />
          </Link>

          <ThemeToggle />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12 md:px-6">
        <section
          aria-labelledby="login-heading"
          className="w-full max-w-md rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-6 md:p-8"
        >
          <div className="mb-6 space-y-2 text-start">
            <h1
              id="login-heading"
              className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary"
            >
              دخول غرفة التحرير
            </h1>
            <p className="text-[length:var(--text-meta)] leading-[var(--leading-meta)] text-ink-secondary">
              سجّل الدخول بحسابك التحريري للوصول إلى لوحة الإنتاج والمراجعة.
            </p>
          </div>

          <Suspense
            fallback={
              <div className="py-6 text-center text-[length:var(--text-meta)] text-ink-muted">
                جاري تجهيز نموذج الدخول…
              </div>
            }
          >
            <LoginFormContainer searchParamsPromise={searchParams} />
          </Suspense>
        </section>
      </main>

      <footer className="border-t border-border-hairline bg-surface-canvas">
        <div
          className="mx-auto flex w-full items-center justify-between px-4 py-5 md:px-6"
          style={{ maxWidth: "var(--container-max)" }}
        >
          <p className="text-[length:var(--text-caption)] text-ink-muted">
            روابط — صحافة هادئة تحترم الانتباه.
          </p>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center text-[length:var(--text-meta)] font-medium text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-ink-primary"
          >
            العودة إلى الموقع
          </Link>
        </div>
      </footer>
    </>
  );
}
