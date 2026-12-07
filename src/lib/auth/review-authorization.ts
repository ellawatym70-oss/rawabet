import { createHmac } from "node:crypto";
import { canPublishOrSchedule, type EditorialProfile } from "@/lib/auth/rbac";
import { matchesReviewPin, normalizeReviewPin } from "@/lib/auth/review-pin";
import { getServerSupabaseSecretEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export async function verifyReviewAuthorization(profile: EditorialProfile, input?: string) {
  if (!canPublishOrSchedule(profile) || !input || !normalizeReviewPin(input)) {
    return { ok: false, error: "أدخل رمز المراجعة المكوّن من ثمانية أرقام." } as const;
  }
  const unavailable = { ok: false, error: "تعذّر التحقق من الرمز. حاول مجددًا بعد قليل." } as const;
  try {
    const admin = createAdminClient();
    const { secretKey } = getServerSupabaseSecretEnv();
    const clientDigest = createHmac("sha256", secretKey)
      .update(`rawabet-review-pin-verify:${profile.id}`).digest("hex");
    const budget = await admin.rpc("consume_request_budget", {
      request_scope: "login", client_digest: clientDigest,
    }).abortSignal(AbortSignal.timeout(3000));
    if (budget.error || budget.data === null || budget.data < 0) return unavailable;
    if (budget.data > 0) {
      return { ok: false, error: "وصلت إلى حد محاولات إدخال الرمز. حاول مجددًا بعد قليل." } as const;
    }

    const credential = await admin.rpc("read_review_pin_digest", { actor_id: profile.id });
    if (credential.error) return unavailable;
    if (!credential.data) return { ok: false, error: "أنشئ رمز المراجعة أولًا." } as const;
    if (!await matchesReviewPin(input, credential.data)) {
      return { ok: false, error: "رمز المراجعة غير صحيح." } as const;
    }
    return { ok: true, admin, digest: credential.data } as const;
  } catch {
    return unavailable;
  }
}
