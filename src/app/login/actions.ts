"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { safeRedirectPath } from "@/lib/auth/rbac";
import { isSupabaseConfigured } from "@/lib/env";
import { checkRequestBudget } from "@/lib/security/request-budget";
import { createClient } from "@/lib/supabase/server";

export interface LoginActionState {
  error?: string;
  notice?: string;
  firebase?: { proof: string; destination: string };
}

const loginSchema = z.object({
  email: z.email({ message: "أدخل بريداً إلكترونياً صالحاً" }),
  password: z
    .string()
    .min(6, { message: "يجب أن تتكون كلمة المرور من 6 أحرف على الأقل" }),
  next: z.string().optional(),
});

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData
): Promise<LoginActionState> {
  const parsed = loginSchema.safeParse({
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
    next: formData.get("next") ? String(formData.get("next")) : undefined,
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      error: firstIssue?.message ?? "تحقق من صحة البريد الإلكتروني وكلمة المرور.",
    };
  }

  if (!isSupabaseConfigured()) {
    return {
      error: "إعدادات الاتصال بقاعدة البيانات غير مكتملة في هذه البيئة.",
    };
  }

  const budget = await checkRequestBudget("login", await headers());
  if (budget.status === "limited") {
    return { error: "وصلت للحد المؤقت لمحاولات الدخول. حاول مجددًا بعد قليل." };
  }
  if (budget.status === "unavailable") {
    return { error: "تسجيل الدخول غير متاح مؤقتًا. حاول مجددًا بعد قليل." };
  }

  if (process.env.RAWABET_FIREBASE_ENROLLMENT === "1" &&
      (formData.get("provider") === "firebase" || process.env.RAWABET_ALLOW_LEGACY_STUDIO_LOGIN !== "1")) {
    const [{ verifyFirebaseMembership }, { openEditorialTabSession }] = await Promise.all([
      import("@/lib/auth/firebase-editorial-enrollment"),
      import("@/lib/auth/firebase-editorial-session"),
    ]);
    const resend = formData.get("decision") === "resend";
    const status = await verifyFirebaseMembership(parsed.data.email, parsed.data.password, resend);
    if (status === "pending") return { notice: "طلبك قيد المراجعة. يمكنك الدخول بعد اعتماد مدير النظام." };
    if (status === "rejected") return { notice: "تم رفض الطلب. تواصل مع مدير النظام." };
    if (status === "verification_sent") return { notice: "تم إرسال رابط تأكيد جديد." };
    if (status === "verification_required") return { notice: "أكد بريدك أولًا، أو اطلب رابط تأكيد جديد." };
    if (typeof status === "object") {
      const proof = await openEditorialTabSession(status.profileId);
      const next = safeRedirectPath(parsed.data.next, "/studio");
      if (proof) return { firebase: { proof, destination: next.startsWith("/studio/") ? next : "/studio" } };
    }
    return { error: "تعذّر دخول غرفة التحرير. تحقق من البريد وكلمة المرور وحاول مجددًا." };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return {
      error:
        "تعذّر تسجيل الدخول. تحقق من البريد الإلكتروني وكلمة المرور وحاول مرة أخرى.",
    };
  }

  const candidateNext = safeRedirectPath(parsed.data.next, "/studio");
  const destination = candidateNext === "/login" ? "/studio" : candidateNext;
  redirect(destination);
}
