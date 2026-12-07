"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { registerFirebaseInvitedMember } from "./firebase-actions";

export function FirebaseJoinForm({ invite }: { invite: string }) {
  const [state, action, pending] = useActionState(registerFirebaseInvitedMember, {});
  if (state.registered) {
    return (
      <div className="flex flex-col gap-[var(--space-4)]">
        <p role="status">{state.mailSent
          ? "أرسلنا رابط تأكيد البريد. افتح الرابط ثم سجّل دخولك لإرسال طلب الانضمام."
          : "تم إنشاء الحساب. يمكنك طلب رسالة تأكيد جديدة من صفحة الدخول."}</p>
        <Link href="/login" className="underline">الانتقال إلى صفحة الدخول</Link>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-[var(--space-4)]">
      <input type="hidden" name="invite" value={invite} />
      <FormField htmlFor="firebase-join-name" label="الاسم الكامل" required>
        <Input id="firebase-join-name" name="name" autoComplete="name" minLength={2} maxLength={100} required />
      </FormField>
      <FormField htmlFor="firebase-join-password" label="كلمة المرور" hint="استخدم ٨ أحرف على الأقل." required>
        <Input id="firebase-join-password" name="password" type="password" autoComplete="new-password"
          minLength={8} maxLength={128} aria-describedby="firebase-join-password-hint" required />
      </FormField>
      {state.error && <p className="text-status-danger" role="alert">{state.error}</p>}
      <Button variant="primary" size="public" type="submit" loading={pending}>إنشاء الحساب وإرسال رابط التأكيد</Button>
    </form>
  );
}
