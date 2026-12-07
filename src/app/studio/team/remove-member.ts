"use server";

import { createHmac } from "node:crypto";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canManageUsers } from "@/lib/auth/rbac";
import { getCurrentEditorialUser } from "@/lib/auth/session";
import { getPublicSupabaseEnv, getServerSupabaseSecretEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const removalInput = z.object({ id: z.uuid(), password: z.string().min(1).max(1024) });

export async function removeTeamMemberAction(input: z.input<typeof removalInput>) {
  const actor = await getCurrentEditorialUser();
  if (!actor || !canManageUsers(actor)) {
    return { ok: false, error: "إزالة الأعضاء متاحة لمدير النظام فقط." };
  }

  const parsed = removalInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "أدخل كلمة مرور حسابك لتأكيد الإزالة." };
  const { id, password } = parsed.data;
  if (id === actor.id) return { ok: false, error: "استخدم حساب مدير آخر لإزالة حسابك." };

  const unavailable = { ok: false, error: "تعذّرت إزالة العضو الآن. حاول مجددًا بعد قليل." };
  const invalidPassword = { ok: false, error: "تعذّر تأكيد كلمة مرور حسابك." };
  try {
    const admin = createAdminClient();
    const { secretKey } = getServerSupabaseSecretEnv();
    const clientDigest = createHmac("sha256", secretKey).update(`rawabet-team-removal:${actor.id}`).digest("hex");
    const budget = await admin.rpc("consume_request_budget", {
      request_scope: "login", client_digest: clientDigest,
    }).abortSignal(AbortSignal.timeout(3000));
    if (budget.error || budget.data === null || budget.data < 0) return unavailable;
    if (budget.data > 0) {
      return { ok: false, error: "وصلت إلى حد محاولات التأكيد. حاول مجددًا بعد قليل." };
    }

    const firebaseSession = process.env.RAWABET_FIREBASE_ENROLLMENT === "1"
      ? await (await import("@/lib/auth/firebase-editorial-session")).getFirebaseEditorialDbSession() : null;
    if (firebaseSession) {
      const { getFirebaseEditorialAccounts } = await import("@/lib/auth/firebase-editorial-enrollment");
      const confirmation = actor.email && await getFirebaseEditorialAccounts()?.signIn(actor.email, password);
      if (!confirmation || !confirmation.emailVerified || confirmation.uid !== actor.id || firebaseSession.profileId !== actor.id) {
        return invalidPassword;
      }
    } else {
      const current = await (await createClient()).auth.getUser();
      const email = current.data.user?.email;
      if (current.error || current.data.user?.id !== actor.id || !email) return unavailable;
      const { url, publishableKey } = getPublicSupabaseEnv();
      const isolatedAuth = createSupabaseClient(url, publishableKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const confirmation = await isolatedAuth.auth.signInWithPassword({ email, password });
      if (confirmation.error || confirmation.data.user?.id !== actor.id) return invalidPassword;
    }

    const result = await admin.rpc("remove_editorial_member", { actor_id: actor.id, member_id: id });
    if (result.error) return unavailable;
    if (!result.data) return { ok: false, error: "تعذّرت إزالة هذا الحساب. حدّث قائمة الفريق وحاول مجددًا." };
    revalidatePath("/studio/team");
    return { ok: true };
  } catch {
    return unavailable;
  }
}
