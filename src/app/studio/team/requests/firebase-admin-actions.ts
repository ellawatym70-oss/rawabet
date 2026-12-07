"use server";

import { z } from "zod";
import { allowsLegacyEditorialLogin, getFirebaseEditorialAccounts, getFirebaseEditorialIssuer, isFirebaseEnrollmentEnabled } from "@/lib/auth/firebase-editorial-enrollment";
import { canManageUsers } from "@/lib/auth/rbac";
import { getCurrentEditorialUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createLegacyAuthClient } from "@/lib/supabase/server";

export interface LinkFirebaseAdminState { error?: string; notice?: string }

export async function linkCurrentAdminToFirebase(
  _state: LinkFirebaseAdminState, form: FormData,
): Promise<LinkFirebaseAdminState> {
  const accounts = isFirebaseEnrollmentEnabled() && allowsLegacyEditorialLogin() ? getFirebaseEditorialAccounts() : null;
  const issuer = getFirebaseEditorialIssuer();
  if (!accounts || !issuer) return { error: "ربط Firebase غير متاح في هذه البيئة." };
  const profile = await getCurrentEditorialUser();
  if (!profile || !canManageUsers(profile)) return { error: "ربط حساب الإدارة متاح لمدير النظام فقط." };
  const current = await (await createLegacyAuthClient()).auth.getUser();
  const email = current.data.user?.email?.toLowerCase();
  if (current.error || current.data.user?.id !== profile.id || !email) {
    return { error: "سجّل الدخول بحساب الإدارة الحالي أولًا." };
  }
  const password = z.string().min(12).max(128).safeParse(form.get("newPassword"));
  if (!password.success) return { error: "اختر كلمة مرور لـFirebase من ١٢ حرفًا على الأقل." };

  try {
    let identity = await accounts.signIn(email, password.data);
    if (!identity) {
      await accounts.create({ uid: profile.id, email, name: profile.full_name, password: password.data });
      identity = await accounts.signIn(email, password.data);
    }
    if (!identity || identity.uid !== profile.id || identity.email.toLowerCase() !== email) {
      return { error: "تعذّر مطابقة حساب الإدارة في Firebase." };
    }
    if (!identity.emailVerified) {
      const sent = await accounts.sendVerification(identity.idToken);
      return sent ? { notice: "اتبع رابط تأكيد البريد، ثم ارجع وأدخل نفس كلمة المرور لإتمام الربط." }
        : { error: "تعذّر إرسال رسالة تأكيد البريد." };
    }
    const result = await createAdminClient().rpc("link_existing_firebase_admin", {
      admin_id: profile.id, confirmed_email: email, firebase_issuer: issuer,
    });
    return result.data && !result.error ? { notice: "تم ربط حساب الإدارة. يمكنك الآن الدخول من Firebase." }
      : { error: "تعذّر ربط حساب الإدارة." };
  } catch {
    return { error: "تعذّر إكمال الربط الآن. حاول مجددًا بعد قليل." };
  }
}
