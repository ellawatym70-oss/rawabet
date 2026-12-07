"use client";

import { useActionState, useEffect, useState } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { loginAction, type LoginActionState } from "./actions";
import { initializeStudioTabTransport, storeStudioTabProof } from "@/lib/auth/studio-tab-browser";

const INITIAL_STATE: LoginActionState = {};

export function LoginForm({ nextPath, firebaseEnabled, legacyAllowed }: {
  nextPath: string; firebaseEnabled: boolean; legacyAllowed: boolean;
}) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    INITIAL_STATE
  );
  const [firebase, setFirebase] = useState(firebaseEnabled);
  const [browserError, setBrowserError] = useState("");

  useEffect(() => {
    if (!state.firebase) return;
    const { proof, destination } = state.firebase;
    void initializeStudioTabTransport().then((ready) => {
      if (ready && storeStudioTabProof(proof)) window.location.assign(destination);
      else setBrowserError("تعذّر بدء جلسة التحرير في المتصفح.");
    });
  }, [state.firebase]);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={nextPath} />
      <input type="hidden" name="provider" value={firebase ? "firebase" : "supabase"} />

      {state.error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[var(--radius-control)] border border-status-danger bg-surface-subtle p-3.5 text-[length:var(--text-meta)] leading-[var(--leading-meta)] text-status-danger"
        >
          <AlertCircle
            size={18}
            strokeWidth={1.75}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <span>{state.error}</span>
        </div>
      ) : null}
      {state.notice && <p role="status">{state.notice}</p>}
      {browserError && <p role="alert" className="text-status-danger">{browserError}</p>}

      <FormField htmlFor="login-email" label="البريد الإلكتروني" required>
        <Input
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
          latinAlign
          required
          placeholder="editor@rawabet.example"
        />
      </FormField>

      <FormField htmlFor="login-password" label="كلمة المرور" required>
        <Input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          latinAlign
          required
          minLength={6}
        />
      </FormField>

      <Button
        type="submit"
        variant="primary"
        size="public"
        loading={isPending}
        name="decision"
        value="login"
        className="w-full"
      >
        تسجيل الدخول
      </Button>

      {firebase && (
        <Button type="submit" variant="secondary" size="public" disabled={isPending} name="decision" value="resend">
          إعادة إرسال رابط تأكيد البريد
        </Button>
      )}
      {firebaseEnabled && legacyAllowed && (
        <Button type="button" variant="ghost" size="public" onClick={() => setFirebase((current) => !current)}>
          {firebase ? "الدخول بحساب الإدارة الحالي" : "الدخول بحساب Firebase"}
        </Button>
      )}

      <p className="border-t border-border-hairline pt-4 text-center text-[length:var(--text-caption)] leading-[var(--leading-caption)] text-ink-muted">
        الدخول مخصص لفريق تحرير روابط فقط.
      </p>
    </form>
  );
}
