"use server";

import { createHmac } from "node:crypto";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { canPublishOrSchedule } from "@/lib/auth/rbac";
import { createReviewPinDigest, normalizeReviewPin } from "@/lib/auth/review-pin";
import { getCurrentEditorialUser } from "@/lib/auth/session";
import { getPublicSupabaseEnv, getServerSupabaseSecretEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export interface ReviewPinSetupState {
  error?: string;
  saved?: boolean;
}

export async function initializeReviewPinAction(
  _state: ReviewPinSetupState,
  form: FormData,
): Promise<ReviewPinSetupState> {
  const profile = await getCurrentEditorialUser();
  if (!profile || !canPublishOrSchedule(profile)) {
    return { error: "إعداد رمز المراجعة متاح لرئيس التحرير فقط." };
  }

  const pin = normalizeReviewPin(String(form.get("pin") ?? ""));
  const confirmation = normalizeReviewPin(String(form.get("confirmation") ?? ""));
  const password = form.get("password");
  if (!pin || pin !== confirmation) {
    return { error: "أدخل رمزًا من ثمانية أرقام وتحقق من تطابقه في الحقلين." };
  }
  if (typeof password !== "string" || !password || password.length > 1024) {
    return { error: "أدخل كلمة مرور حسابك لتأكيد هويتك." };
  }

  const unavailable = { error: "تعذّر إعداد رمز المراجعة الآن. حاول مجددًا بعد قليل." };
  try {
    const admin = createAdminClient();
    const { secretKey } = getServerSupabaseSecretEnv();
    const clientDigest = createHmac("sha256", secretKey)
      .update(`rawabet-review-pin-setup:${profile.id}`)
      .digest("hex");
    const budget = await admin.rpc("consume_request_budget", {
      request_scope: "login",
      client_digest: clientDigest,
    }).abortSignal(AbortSignal.timeout(3000));
    if (budget.error || budget.data === null || budget.data < 0) return unavailable;
    if (budget.data > 0) {
      return { error: "وصلت إلى حد محاولات التأكيد. حاول مجددًا بعد قليل." };
    }

    const firebaseSession = process.env.RAWABET_FIREBASE_ENROLLMENT === "1"
      ? await (await import("@/lib/auth/firebase-editorial-session")).getFirebaseEditorialDbSession() : null;
    if (firebaseSession) {
      const { getFirebaseEditorialAccounts } = await import("@/lib/auth/firebase-editorial-enrollment");
      const confirmation = profile.email && await getFirebaseEditorialAccounts()?.signIn(profile.email, password);
      if (!confirmation || !confirmation.emailVerified || confirmation.uid !== firebaseSession.profileId) {
        return { error: "تعذّر تأكيد كلمة مرور الحساب." };
      }
    } else {
      const current = await (await createClient()).auth.getUser();
      const email = current.data.user?.email;
      if (current.error || current.data.user?.id !== profile.id || !email) return unavailable;
      const { url, publishableKey } = getPublicSupabaseEnv();
      const isolatedAuth = createSupabaseClient(url, publishableKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const confirmation = await isolatedAuth.auth.signInWithPassword({ email, password });
      if (confirmation.error || confirmation.data.user?.id !== profile.id) {
        return { error: "تعذّر تأكيد كلمة مرور الحساب." };
      }
    }

    const reset = form.get("reset") === "1";
    const result = await admin.rpc(reset ? "reset_review_pin" : "initialize_review_pin", {
      actor_id: profile.id,
      digest: await createReviewPinDigest(pin),
    });
    if (result.error) return unavailable;
    return result.data
      ? { saved: true }
      : { error: reset ? "لا يوجد رمز محفوظ لهذا الحساب. احفظه أولًا." : "يوجد رمز محفوظ بالفعل. اختر «إعادة تعيين الرمز» لتغييره." };
  } catch {
    return unavailable;
  }
}
