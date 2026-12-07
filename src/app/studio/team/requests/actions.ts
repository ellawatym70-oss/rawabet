"use server";

import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { createInvitationToken, digestInvitation } from "@/lib/auth/editorial-invitation";
import { canManageUsers } from "@/lib/auth/rbac";
import { getCurrentEditorialUser } from "@/lib/auth/session";
import { getPublicSiteUrl } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { allowsLegacyEditorialLogin, getFirebaseEditorialAccounts, getFirebaseEditorialIssuer, isFirebaseEnrollmentEnabled } from "@/lib/auth/firebase-editorial-enrollment";

export interface InvitationState { error?: string; link?: string }
export interface MembershipDecisionState { error?: string; notice?: string }

export async function issueEditorialInvitation(
  _state: InvitationState, form: FormData,
): Promise<InvitationState> {
  const profile = await getCurrentEditorialUser();
  if (!profile || !canManageUsers(profile)) return { error: "إصدار الدعوات متاح لمدير النظام فقط." };
  const email = z.email().safeParse(String(form.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return { error: "أدخل بريدًا إلكترونيًا صالحًا." };
  const site = getPublicSiteUrl();
  if (!site) return { error: "رابط الموقع غير مضبوط. تعذّر إنشاء الدعوة." };
  const token = createInvitationToken();
  const digest = digestInvitation(token);
  if (!digest) return { error: "تعذّر إصدار الدعوة." };
  const args = { admin_id: profile.id, invited_email: email.data, invitation_digest: digest };
  const admin = createAdminClient();
  const name = String(form.get("name") ?? "").trim();
  if (name && !z.string().min(2).max(100).safeParse(name).success) return { error: "أدخل اسمًا من حرفين إلى ١٠٠ حرف." };
  const { data, error } = isFirebaseEnrollmentEnabled()
    ? await admin.rpc("issue_firebase_invitation", { ...args, member_name: name || undefined })
    : await admin.rpc("create_editorial_invitation", args);
  if (error) return { error: "تعذّر إصدار الدعوة. حاول مجددًا بعد قليل." };
  if (!data) return { error: "لهذا البريد حساب فعّال أو طلب انضمام مسجّل بالفعل." };
  const link = new URL("/join", site);
  link.searchParams.set("invite", token);
  return { link: link.toString() };
}

export async function decideEditorialMembership(
  _state: MembershipDecisionState, form: FormData,
): Promise<MembershipDecisionState> {
  const profile = await getCurrentEditorialUser();
  if (!profile || !canManageUsers(profile)) return { error: "مراجعة الطلبات متاحة لمدير النظام فقط." };
  const id = z.uuid().safeParse(form.get("id"));
  const decision = form.get("decision");
  const role = z.enum(["editor_in_chief", "editor", "writer", "media_manager"]).nullable()
    .safeParse(decision === "reject" ? null : form.get("role"));
  if (!id.success || !role.success || (decision !== "approve" && decision !== "reject") ||
      (decision === "approve" && role.data === null)) {
    return { error: "اختر قرارًا ودورًا صالحين لهذا العضو." };
  }
  const firebase = isFirebaseEnrollmentEnabled() && form.get("provider") === "firebase";
  if (!firebase && !allowsLegacyEditorialLogin()) {
    return { error: "انتهى التسجيل بالطريقة القديمة. أنشئ دعوة جديدة عبر Firebase." };
  }
  const admin = createAdminClient();
  const issuer = firebase ? getFirebaseEditorialIssuer() : null;
  if (firebase && !issuer) return { error: "إعدادات Firebase غير مكتملة." };
  if (firebase && role.data) {
    const list = await admin.rpc("list_firebase_memberships", { admin_id: profile.id });
    const member = list.data?.find((item) => item.firebase_uid === id.data);
    if (!member || list.error) return { error: "الطلب غير متاح للمراجعة. حدّث الصفحة." };
    const identity = await getFirebaseEditorialAccounts()?.getAccountByUid(member.firebase_uid).catch(() => null);
    if (!identity?.emailVerified || identity.email.toLowerCase() !== member.email) {
      return { error: "تعذّر تأكيد إن البريد الموثّق ما زال مرتبطًا بحساب العضو." };
    }
    const existing = await admin.auth.admin.getUserById(member.firebase_uid);
    if (!existing.data.user) {
      if (existing.error && existing.error.status !== 404) return { error: "تعذّر التحقق من حساب العضو." };
      const created = await admin.auth.admin.createUser({
        id: member.firebase_uid,
        email: member.email,
        password: randomBytes(32).toString("base64url"),
        email_confirm: true,
        user_metadata: { full_name: member.display_name },
        app_metadata: { rawabet_credential_provider: "firebase" },
      });
      if (created.error || created.data.user?.id !== member.firebase_uid) {
        return { error: "تعذّر تجهيز ملف العضو. تحقق من عدم وجود حساب آخر بنفس البريد." };
      }
    } else if (existing.data.user.email !== member.email ||
        existing.data.user.app_metadata.rawabet_credential_provider !== "firebase") {
      return { error: "الحساب الحالي يحتاج ربطًا مقصودًا بهوية Firebase." };
    }
  }
  const { data, error } = issuer
    ? await admin.rpc("decide_firebase_membership", { admin_id: profile.id, firebase_id: id.data, assigned_role: role.data, firebase_issuer: issuer })
    : await admin.rpc("decide_editorial_request", { admin_id: profile.id, target_id: id.data, assigned_role: role.data });
  if (error) return { error: "تعذّر حفظ القرار. حاول مجددًا بعد قليل." };
  if (!data) return { error: "الطلب غير متاح للمراجعة. حدّث الصفحة للتحقق من حالته." };
  revalidatePath("/studio/team/requests");
  revalidatePath("/studio/team");
  return { notice: decision === "reject" ? "تم رفض الطلب." : "تم تفعيل الحساب بالدور المحدد." };
}
