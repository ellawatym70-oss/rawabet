"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { requestInvitationCode, submitInvitationRequest } from "./actions";

export function JoinForm({ invite }: { invite: string }) {
  const [showCode, setShowCode] = useState(false);
  const [registration, sendCode, sending] = useActionState(requestInvitationCode, {});
  const [request, submitCode, submitting] = useActionState(submitInvitationRequest, {});

  if (request.stage === "pending") {
    return (
      <div className="flex flex-col gap-[var(--space-4)]">
        <p role="status">طلبك قيد المراجعة. يتيح لك مدير النظام الدخول بعد اعتماد طلبك وتحديد دورك.</p>
        <Link href="/studio" className="underline">الانتقال إلى غرفة التحرير</Link>
      </div>
    );
  }

  const enteringCode = registration.stage === "code" || showCode;
  return (
    <div className="flex flex-col gap-[var(--space-4)]">
      {enteringCode ? (
        <form action={submitCode} className="flex flex-col gap-[var(--space-4)]">
          <input type="hidden" name="invite" value={invite} />
          <FormField htmlFor="join-code" label="رمز تأكيد البريد" required>
            <Input id="join-code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required />
          </FormField>
          {request.error && <p role="alert" className="text-status-danger">{request.error}</p>}
          <Button variant="primary" size="public" type="submit" loading={submitting}>تأكيد البريد وإرسال الطلب</Button>
        </form>
      ) : (
        <form action={sendCode} className="flex flex-col gap-[var(--space-4)]">
          <input type="hidden" name="invite" value={invite} />
          <FormField htmlFor="join-name" label="الاسم الكامل" required>
            <Input id="join-name" name="name" autoComplete="name" minLength={2} maxLength={100} required />
          </FormField>
          <FormField htmlFor="join-password" label="كلمة المرور" hint="استخدم ٨ أحرف على الأقل." required>
            <Input id="join-password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} aria-describedby="join-password-hint" required />
          </FormField>
          <Button variant="primary" size="public" type="submit" loading={sending}>إنشاء الحساب وإرسال رمز التأكيد</Button>
        </form>
      )}

      {registration.error && <p role="alert" className="text-status-danger">{registration.error}</p>}
      <div className="flex flex-wrap gap-[var(--space-3)]">
        <form action={sendCode}>
          <input type="hidden" name="invite" value={invite} />
          <input type="hidden" name="mode" value="existing" />
          <Button variant="secondary" size="public" type="submit" disabled={sending || submitting}>
            {enteringCode ? "إرسال رمز جديد" : "لديّ حساب وأحتاج رمز التأكيد"}
          </Button>
        </form>
        {!enteringCode && (
          <Button variant="ghost" size="public" type="button" onClick={() => setShowCode(true)}>عندي رمز تأكيد</Button>
        )}
      </div>
    </div>
  );
}
