"use server";

import { createHmac } from "node:crypto";
import { z } from "zod";
import { digestInvitation } from "@/lib/auth/editorial-invitation";
import { getServerSupabaseSecretEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export interface JoinState { error?: string; stage?: "code" | "pending" }

const invalidInvite = { error: "الدعوة غير صالحة أو انتهت. اطلب رابطًا جديدًا من مدير النظام." };
const unavailable = { error: "تعذّر إكمال الطلب الآن. حاول مرة أخرى بعد قليل." };

async function prepareInvitation(form: FormData) {
  const token = form.get("invite");
  const digest = typeof token === "string" ? digestInvitation(token) : null;
  if (!digest) return invalidInvite;
  const admin = createAdminClient();
  const invitation = await admin.rpc("find_editorial_invitation", { invitation_digest: digest });
  if (invitation.error) return unavailable;
  if (!invitation.data) return invalidInvite;
  const email = invitation.data;
  const clientDigest = createHmac("sha256", getServerSupabaseSecretEnv().secretKey)
    .update(`rawabet-editorial-invitation:${email}`).digest("hex");
  const budget = await admin.rpc("consume_request_budget", {
    request_scope: "login", client_digest: clientDigest,
  }).abortSignal(AbortSignal.timeout(3000));
  if (budget.error || budget.data === null || budget.data < 0) return unavailable;
  if (budget.data > 0) return { error: "وصلت إلى حد المحاولات. حاول مجددًا بعد قليل." };
  return { admin, email, digest };
}

export async function requestInvitationCode(_state: JoinState, form: FormData): Promise<JoinState> {
  if (process.env.RAWABET_FIREBASE_ENROLLMENT === "1") return invalidInvite;
  try {
    const invitation = await prepareInvitation(form);
    if ("error" in invitation) return invitation;
    const supabase = await createClient();
    if (form.get("mode") === "existing") {
      const { error } = await supabase.auth.signInWithOtp({
        email: invitation.email, options: { shouldCreateUser: false },
      });
      return error ? { error: "تعذّر إرسال رمز جديد. لو دي أول مرة، أنشئ حسابك من نفس الدعوة." } : { stage: "code" };
    }

    const fields = z.object({ name: z.string().trim().min(2).max(100), password: z.string().min(8).max(128) })
      .safeParse({ name: form.get("name"), password: form.get("password") });
    if (!fields.success) return { error: "أدخل اسمك واختر كلمة مرور من ٨ أحرف على الأقل." };
    const { data, error } = await supabase.auth.signUp({
      email: invitation.email, password: fields.data.password,
      options: { data: { full_name: fields.data.name } },
    });
    if (data.session) {
      await supabase.auth.signOut({ scope: "local" });
      return { error: "تأكيد البريد غير متاح حاليًا. تواصل مع مدير النظام." };
    }
    return error ? { error: "تعذّر إنشاء الحساب. لو لديك حساب بالفعل، اطلب رمزًا جديدًا." } : { stage: "code" };
  } catch {
    return unavailable;
  }
}

export async function submitInvitationRequest(_state: JoinState, form: FormData): Promise<JoinState> {
  if (process.env.RAWABET_FIREBASE_ENROLLMENT === "1") return invalidInvite;
  const rawCode = form.get("code");
  const code = typeof rawCode === "string" ? rawCode.trim().replace(/[٠-٩۰-۹]/g, (digit) =>
    String(digit.charCodeAt(0) - (digit >= "۰" ? 0x06f0 : 0x0660))) : "";
  if (!/^\d{6}$/.test(code)) {
    return { error: "أدخل رمز البريد المكوّن من ستة أرقام." };
  }
  try {
    const invitation = await prepareInvitation(form);
    if ("error" in invitation) return invitation;
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({ email: invitation.email, token: code, type: "email" });
    if (error || !data.user?.email_confirmed_at || data.user.email?.toLowerCase() !== invitation.email) {
      return { error: "رمز البريد غير صحيح أو انتهت صلاحيته." };
    }
    const result = await invitation.admin.rpc("submit_editorial_request", {
      account_id: data.user.id, invitation_digest: invitation.digest,
    });
    if (result.error) return unavailable;
    return result.data === "pending" ? { stage: "pending" } : invalidInvite;
  } catch {
    return unavailable;
  }
}
