"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { confirmEditorialFirebaseEmail } from "./actions";

export function VerificationForm({ code }: { code: string }) {
  const [state, action, pending] = useActionState(confirmEditorialFirebaseEmail, {});
  if (state.message) return <p role="status">{state.message}</p>;
  return (
    <form action={action} className="flex flex-col items-start gap-[var(--space-4)]">
      <input type="hidden" name="code" value={code} />
      {state.error && <p role="alert" className="text-status-danger">{state.error}</p>}
      <Button type="submit" variant="primary" loading={pending}>تأكيد بريدي الإلكتروني</Button>
    </form>
  );
}
