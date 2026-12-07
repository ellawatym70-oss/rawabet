"use client";

import { useStudioProfile } from "@/components/studio/views/StudioSessionGate";
import { canPublishOrSchedule } from "@/lib/auth/rbac";
import { ReviewQueue } from "./ReviewQueue";

export default function ReviewRoomPage() {
  const profile = useStudioProfile();
  if (!canPublishOrSchedule(profile)) return <p role="alert">قسم المراجعة متاح لرئيس التحرير فقط.</p>;
  return (
    <section className="mx-auto flex max-w-prose flex-col gap-[var(--space-6)]">
      <h1 className="text-[length:var(--text-h2)] font-semibold">قيد المراجعة</h1>
      <ReviewQueue />
    </section>
  );
}
