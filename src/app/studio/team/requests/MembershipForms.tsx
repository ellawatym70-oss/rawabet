"use client";

import { useActionState, useEffect } from "react";
import { useRefreshBrowserData } from "@/components/ui/BrowserData";
import { ROLE_LABELS } from "@/lib/auth/rbac";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { decideEditorialMembership, issueEditorialInvitation } from "./actions";
import { linkCurrentAdminToFirebase } from "./firebase-admin-actions";

export function FirebaseAdminLinkForm() {
  const [state, action, pending] = useActionState(linkCurrentAdminToFirebase, {});
  return (
    <details className="border-t border-border-hairline pt-[var(--space-4)]">
      <summary className="cursor-pointer font-semibold">ربط حساب الإدارة بـFirebase</summary>
      <form action={action} className="flex flex-col gap-[var(--space-3)] py-[var(--space-4)]">
        <FormField htmlFor="admin-firebase-password" label="كلمة مرور حسابك على Firebase" required>
          <Input id="admin-firebase-password" name="newPassword" type="password" autoComplete="new-password"
            minLength={12} maxLength={128} required />
        </FormField>
        <Button type="submit" size="studio" variant="primary" loading={pending} className="self-start">ربط حساب الإدارة</Button>
        {state.error && <p role="alert" className="text-status-danger">{state.error}</p>}
        {state.notice && <p role="status">{state.notice}</p>}
      </form>
    </details>
  );
}

export function InvitationForm({ firebaseEnabled = false }: { firebaseEnabled?: boolean }) {
  const [state, action, pending] = useActionState(issueEditorialInvitation, {});
  return (
    <div className="flex flex-col gap-[var(--space-4)]">
      <form action={action} className="flex flex-col gap-[var(--space-3)]">
        {firebaseEnabled && (
          <FormField htmlFor="invite-name" label="اسم العضو" hint="أضف الاسم لإنشاء حساب مبدئي، أو اتركه فارغًا لإرسال دعوة.">
            <Input id="invite-name" name="name" density="studio" minLength={2} maxLength={100} aria-describedby="invite-name-hint" />
          </FormField>
        )}
        <FormField htmlFor="invite-email" label="البريد الإلكتروني لصاحب الدعوة" required>
          <Input id="invite-email" name="email" type="email" density="studio" autoComplete="off" latinAlign required />
        </FormField>
        <Button type="submit" size="studio" variant="primary" loading={pending} className="self-start">
          {firebaseEnabled ? "إنشاء رابط الانضمام" : "إنشاء رابط الدعوة"}
        </Button>
      </form>
      {state.error && <p role="alert" className="text-status-danger">{state.error}</p>}
      {state.link && (
        <FormField htmlFor="new-invite-link" label="رابط الدعوة" hint="انسخ الرابط وشاركه مع صاحب البريد. يظل صالحًا سبعة أيام حتى يرسل طلبه.">
          <Input id="new-invite-link" readOnly density="studio" latinAlign value={state.link}
            aria-describedby="new-invite-link-hint" onFocus={(event) => event.currentTarget.select()} />
        </FormField>
      )}
    </div>
  );
}

export function MembershipDecisionForm({ id, provider }: { id: string; provider?: "firebase" }) {
  const [state, action, pending] = useActionState(decideEditorialMembership, {});
  const refresh = useRefreshBrowserData();
  useEffect(() => { if (state.notice) refresh(); }, [refresh, state.notice]);
  return (
    <form action={action} className="flex flex-col gap-[var(--space-3)]">
      <input type="hidden" name="id" value={id} />
      {provider && <input type="hidden" name="provider" value={provider} />}
      <FormField htmlFor={`role-${id}`} label="الدور التحريري">
        <Select id={`role-${id}`} name="role" defaultValue="" density="studio">
          <option value="" disabled>اختر الدور</option>
          {(["editor_in_chief", "editor", "writer", "media_manager"] as const).map((role) => (
            <option key={role} value={role}>{ROLE_LABELS[role]}</option>
          ))}
        </Select>
      </FormField>
      <div className="flex flex-wrap gap-[var(--space-3)]">
        <Button type="submit" name="decision" value="approve" size="studio" variant="primary" loading={pending}>سماح</Button>
        <Button type="submit" name="decision" value="reject" size="studio" variant="secondary" disabled={pending}>رفض الطلب</Button>
      </div>
      {state.error && <p role="alert" className="text-status-danger">{state.error}</p>}
      {state.notice && <p role="status">{state.notice}</p>}
    </form>
  );
}
