import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { digestInvitation } from "@/lib/auth/editorial-invitation";
import { isFirebaseEnrollmentEnabled } from "@/lib/auth/firebase-editorial-enrollment";
import { JoinForm } from "./JoinForm";
import { FirebaseJoinForm } from "./FirebaseJoinForm";

export const metadata: Metadata = {
  title: "الانضمام إلى فريق التحرير",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

async function Invitation({ params }: { params: Promise<{ invite?: string }> }) {
  const { invite } = await params;
  if (typeof invite !== "string" || !digestInvitation(invite)) {
    return <p>افتح رابط الدعوة المرسل من مدير النظام، أو <Link href="/login" className="underline">سجّل الدخول</Link> لو حسابك مفعّل.</p>;
  }
  return isFirebaseEnrollmentEnabled() ? <FirebaseJoinForm invite={invite} /> : <JoinForm invite={invite} />;
}

export default function JoinPage({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-[var(--space-6)] px-[var(--space-4)] py-[var(--space-12)]">
      <h1 className="text-[length:var(--text-h2)] font-semibold">الانضمام إلى فريق التحرير</h1>
      <Suspense fallback={<p role="status">جارٍ تحميل الدعوة…</p>}><Invitation params={searchParams} /></Suspense>
    </main>
  );
}
