"use client";

import { useStudioProfile } from "@/components/studio/views/StudioSessionGate";
import { canPublishOrSchedule } from "@/lib/auth/rbac";
import { ReviewPinSetupForm } from "./ReviewPinSetupForm";

export default function ReviewPinSetupPage() {
  const profile = useStudioProfile();
  if (!canPublishOrSchedule(profile)) {
    return <p role="alert">إعداد رمز المراجعة متاح لرئيس التحرير فقط.</p>;
  }

  return (
    <section className="mx-auto flex max-w-prose flex-col gap-[var(--space-6)]">
      <h1 className="text-[length:var(--text-h2)] font-semibold">إعداد رمز المراجعة</h1>
      <ReviewPinSetupForm />
    </section>
  );
}
