"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { initializeReviewPinAction } from "./actions";

export function ReviewPinSetupForm() {
  const [state, action, pending] = useActionState(initializeReviewPinAction, {});
  if (state.saved) return <p role="status">تم حفظ رمز المراجعة.</p>;

  return (
    <form action={action} className="flex flex-col gap-[var(--space-4)]">
      <FormField htmlFor="review-account-password" label="كلمة مرور الحساب" required>
        <Input id="review-account-password" name="password" type="password" autoComplete="current-password" density="studio" required />
      </FormField>
      <FormField htmlFor="review-new-pin" label="رمز المراجعة" hint="اختر رمزًا من ثمانية أرقام." required>
        <Input id="review-new-pin" name="pin" type="password" inputMode="numeric" autoComplete="new-password" maxLength={8} density="studio" aria-describedby="review-new-pin-hint" required />
      </FormField>
      <FormField htmlFor="review-confirm-pin" label="تأكيد رمز المراجعة" required>
        <Input id="review-confirm-pin" name="confirmation" type="password" inputMode="numeric" autoComplete="new-password" maxLength={8} density="studio" required />
      </FormField>
      <label className="flex items-center gap-[var(--space-2)]">
        <input type="checkbox" name="reset" value="1" />
        إعادة تعيين الرمز المحفوظ
      </label>
      {state.error && <p role="alert" className="text-status-danger">{state.error}</p>}
      <Button type="submit" variant="primary" size="studio" loading={pending} className="self-start">
        حفظ الرمز
      </Button>
    </form>
  );
}
