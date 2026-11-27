"use server";

import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";

const subscribeSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("أدخل بريداً إلكترونياً صالحاً للاشتراك.")
    .max(254, "البريد الإلكتروني أطول من المسموح."),
  website: z.string().optional(),
});

export interface SubscribeActionResult {
  ok: boolean;
  message: string;
}

/**
 * Calm weekly newsletter subscription with Zod validation + honeypot guard.
 * Persists via server-only createAdminClient() while public.subscribers remains
 * 100% locked against anon access via RLS. Never leaks subscriber existence.
 */
export async function subscribeNewsletterAction(rawInput: {
  email: string;
  website?: string;
}): Promise<SubscribeActionResult> {
  // Silent honeypot rejection: bot trap without touching DB
  if (rawInput.website && rawInput.website.trim().length > 0) {
    return {
      ok: true,
      message: "تم تسجيل اشتراكك في النشرة الأسبوعية الهادئة.",
    };
  }

  const parsed = subscribeSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message:
        parsed.error.issues[0]?.message ??
        "أدخل بريداً إلكترونياً صالحاً للاشتراك.",
    };
  }

  try {
    const admin = createAdminClient();
    const { error } = await admin.from("subscribers").insert({
      email: parsed.data.email,
      status: "pending",
    });

    // Uniform calm confirmation even on unique-violation (prevents account enumeration)
    if (error && error.code !== "23505") {
      return {
        ok: false,
        message: "تعذّر تسجيل الاشتراك حالياً. حاول مجدداً بعد قليل.",
      };
    }

    return {
      ok: true,
      message: "تم تسجيل اشتراكك في النشرة الأسبوعية الهادئة.",
    };
  } catch {
    return {
      ok: false,
      message: "تعذّر تسجيل الاشتراك حالياً. حاول مجدداً بعد قليل.",
    };
  }
}
