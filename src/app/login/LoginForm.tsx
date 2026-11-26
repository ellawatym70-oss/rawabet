"use client";

import { useActionState } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { loginAction, type LoginActionState } from "./actions";

const INITIAL_STATE: LoginActionState = {};

export function LoginForm({ nextPath }: { nextPath: string }) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    INITIAL_STATE
  );

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={nextPath} />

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
        className="w-full"
      >
        تسجيل الدخول
      </Button>

      <p className="border-t border-border-hairline pt-4 text-center text-[length:var(--text-caption)] leading-[var(--leading-caption)] text-ink-muted">
        الدخول مخصص لفريق تحرير روابط فقط.
      </p>
    </form>
  );
}
