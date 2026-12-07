"use server";

import { z } from "zod";
import { getFirebaseEditorialAccounts, isFirebaseEnrollmentEnabled, recordVerifiedFirebaseMembership } from "@/lib/auth/firebase-editorial-enrollment";

export interface VerificationState { error?: string; message?: string }

export async function confirmEditorialFirebaseEmail(_state: VerificationState, form: FormData): Promise<VerificationState> {
  const code = z.string().min(1).max(512).safeParse(form.get("code"));
  const accounts = isFirebaseEnrollmentEnabled() ? getFirebaseEditorialAccounts() : null;
  if (!accounts || !code.success) return { error: "رابط التحقق غير صالح. اطلب رسالة جديدة من صفحة الدخول." };
  try {
    const identity = await accounts.verifyEmailCode(code.data);
    if (!identity) return { error: "رابط التحقق غير صالح أو استُخدم. يمكنك متابعة الطلب من صفحة الدخول." };
    const status = await recordVerifiedFirebaseMembership(identity);
    if (status === "pending") return { message: "تم تأكيد بريدك. طلبك قيد مراجعة مدير النظام." };
    if (status === "approved") return { message: "تم تأكيد بريدك. يمكنك تسجيل الدخول." };
    if (status === "rejected") return { message: "تم تأكيد بريدك. تواصل مع مدير النظام بخصوص طلب الانضمام." };
    return { error: "تعذّر إرسال الطلب. سجّل الدخول ببريدك لاستكماله." };
  } catch {
    return { error: "تعذّر تأكيد البريد الآن. حاول مرة أخرى بعد قليل." };
  }
}
