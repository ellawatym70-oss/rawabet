"use client";

import Link from "next/link";
import { Suspense } from "react";
import { StudioView, StudioViewLoading } from "@/components/studio/views/StudioView";
import { FirebaseAdminLinkForm, InvitationForm, MembershipDecisionForm } from "./MembershipForms";

export default function TeamRequestsPage() {
  return (
    <Suspense fallback={<StudioViewLoading />}>
      <StudioView view="team-requests">
        {({ requests, unavailable, firebaseEnrollment, canLinkFirebaseAdmin }) => (
          <div className="mx-auto flex max-w-prose flex-col gap-[var(--space-8)]">
            <div className="flex flex-col gap-[var(--space-2)]">
              <Link href="/studio/team" className="underline">العودة إلى الفريق</Link>
              <h1 className="text-[length:var(--text-h2)] font-semibold">طلبات الانضمام</h1>
            </div>
            <InvitationForm firebaseEnabled={firebaseEnrollment} />
            {canLinkFirebaseAdmin && <FirebaseAdminLinkForm />}
            <section className="flex flex-col gap-[var(--space-4)] border-t border-border-hairline pt-[var(--space-6)]">
              <h2 className="text-[length:var(--text-h3)] font-semibold">قيد المراجعة</h2>
              {unavailable ? <p role="alert">تعذّر تحميل طلبات الانضمام.</p> : !requests.length ? <p>لا توجد طلبات قيد المراجعة.</p> : (
                <ul className="divide-y divide-border-hairline">
                  {requests.map((request) => (
                    <li key={request.profile_id} className="flex flex-col gap-[var(--space-3)] py-[var(--space-4)]">
                      <p className="font-semibold">{request.full_name}</p>
                      <p className="break-all text-ink-secondary"><bdi>{request.email}</bdi></p>
                      <MembershipDecisionForm id={request.profile_id} provider={request.provider} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </StudioView>
    </Suspense>
  );
}
