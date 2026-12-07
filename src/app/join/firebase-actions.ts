"use server";

import { isFirebaseEnrollmentEnabled, redeemFirebaseEditorialInvite } from "@/lib/auth/firebase-editorial-enrollment";

export interface FirebaseJoinState {
  error?: string;
  registered?: boolean;
  mailSent?: boolean;
}

export async function registerFirebaseInvitedMember(_state: FirebaseJoinState, form: FormData): Promise<FirebaseJoinState> {
  if (!isFirebaseEnrollmentEnabled()) return { error: "التسجيل غير متاح الآن." };
  const result = await redeemFirebaseEditorialInvite(
    String(form.get("invite") ?? ""), String(form.get("name") ?? ""), String(form.get("password") ?? ""),
  );
  if (result === "invalid_invitation") return { error: "الدعوة غير صالحة أو استُخدمت. تأكد من بياناتك أو اطلب رابطًا جديدًا." };
  if (result === "unavailable") return { error: "تعذّر إكمال التسجيل. حاول مرة أخرى بعد قليل." };
  return { registered: true, mailSent: result === "verification_sent" };
}
