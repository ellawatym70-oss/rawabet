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
