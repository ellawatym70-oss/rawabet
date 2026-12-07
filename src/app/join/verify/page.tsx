import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { isFirebaseEnrollmentEnabled } from "@/lib/auth/firebase-editorial-enrollment";
import { VerificationForm } from "./VerificationForm";

export const metadata: Metadata = {
  title: "تأكيد البريد الإلكتروني",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

async function Verification({ searchParams }: { searchParams: Promise<{ mode?: string; oobCode?: string }> }) {
  const { mode, oobCode } = await searchParams;
  return isFirebaseEnrollmentEnabled() && mode === "verifyEmail" && typeof oobCode === "string" && oobCode.length <= 512 && oobCode
    ? <VerificationForm code={oobCode} />
    : <p>افتح رابط تأكيد البريد اللي وصلك في رسالة الدعوة.</p>;
}

export default function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ mode?: string; oobCode?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-[var(--space-6)] px-[var(--space-4)] py-[var(--space-12)]">
      <h1 className="text-[length:var(--text-h2)] font-semibold">تأكيد البريد الإلكتروني</h1>
      <Suspense fallback={<p role="status">جارٍ تحميل الصفحة…</p>}><Verification searchParams={searchParams} /></Suspense>
      <Link className="underline" href="/login">الانتقال إلى صفحة الدخول</Link>
    </main>
  );
}
