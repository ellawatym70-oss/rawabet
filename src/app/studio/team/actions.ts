"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canManageUsers, type UserRole } from "@/lib/auth/rbac";
import { getCurrentEditorialUser } from "@/lib/auth/session";
import { generateEditorialSlug } from "@/lib/editorial/helpers";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export interface TeamActionResult {
  ok: boolean;
  error?: string;
  userId?: string;
}

const userRoleSchema = z.enum([
  "admin",
  "editor_in_chief",
  "editor",
  "writer",
  "media_manager",
]);

const createMemberSchema = z.object({
  email: z.email("أدخل بريداً إلكترونياً صالحاً.").trim().toLowerCase(),
  full_name: z
    .string()
    .trim()
    .min(2, "الاسم الكامل يجب ألا يقل عن حرفين.")
    .max(100),
  slug: z.string().trim().max(90).optional(),
  password: z
    .string()
    .min(8, "كلمة المرور يجب أن تتكون من 8 أحرف على الأقل.")
    .max(128),
  role: userRoleSchema,
  can_review_facts: z.boolean().default(false),
  bio: z.string().trim().max(600).default(""),
});

export async function createTeamMemberAction(
  rawInput: z.input<typeof createMemberSchema>
): Promise<TeamActionResult> {
  if (process.env.RAWABET_FIREBASE_ENROLLMENT === "1") {
    return { ok: false, error: "أنشئ حسابات Firebase من «طلبات الانضمام»." };
  }
  const actor = await getCurrentEditorialUser();
  if (!actor) {
    return { ok: false, error: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً." };
  }
  if (!canManageUsers(actor)) {
    return {
      ok: false,
      error: "إنشاء الحسابات محصور بمدير النظام فقط.",
    };
  }

  const parsed = createMemberSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "تحقق من بيانات العضو الجديد.",
    };
  }

  const { email, full_name, slug, password, role, can_review_facts, bio } =
    parsed.data;

  const baseSlug = generateEditorialSlug(slug || full_name || email.split("@")[0] || "member");
  const supabase = await createClient();

  const { data: existingSlug } = await supabase
    .from("profiles")
    .select("id")
    .eq("slug", baseSlug)
    .maybeSingle();

  const cleanSlug = existingSlug
    ? `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`
    : baseSlug;

  const adminClient = createAdminClient();
  const { data: authCreated, error: authErr } =
    await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name },
    });

  if (authErr || !authCreated.user) {
    return {
      ok: false,
      error: authErr?.message?.toLowerCase().includes("already")
        ? "هذا البريد الإلكتروني مسجّل بالفعل."
        : "تعذّر إنشاء حساب المصادقة للعضو الجديد.",
    };
  }

  const newUserId = authCreated.user.id;

  const { error: profileErr } = await adminClient.from("profiles").upsert(
    {
      id: newUserId,
      full_name,
      slug: cleanSlug,
      email,
      role: role as UserRole,
      can_review_facts,
      bio,
      is_active: true,
    },
    { onConflict: "id" }
  );

  if (profileErr) {
    await adminClient.auth.admin.deleteUser(newUserId);
    return {
      ok: false,
      error: "تعذّر حفظ الملف التعريفي للعضو الجديد.",
    };
  }

  await supabase.from("activity_log").insert({
    actor_id: actor.id,
    entity_type: "profile",
    entity_id: newUserId,
    action: "created",
    metadata: { role, can_review_facts },
  });

  revalidatePath("/studio/team");
  return { ok: true, userId: newUserId };
}

const updateMemberSchema = z.object({
  id: z.uuid("معرّف العضو غير صالح."),
  full_name: z.string().trim().min(2, "الاسم الكامل مطلوب.").max(100),
  slug: z.string().trim().min(2).max(90),
  role: userRoleSchema,
  can_review_facts: z.boolean(),
  is_active: z.boolean(),
  bio: z.string().trim().max(600).default(""),
});

export async function updateTeamMemberAction(
  rawInput: z.input<typeof updateMemberSchema>
): Promise<TeamActionResult> {
  const actor = await getCurrentEditorialUser();
  if (!actor) {
    return { ok: false, error: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً." };
  }
  if (!canManageUsers(actor)) {
    return {
      ok: false,
      error: "تعديل صلاحيات الأعضاء محصور بمدير النظام فقط.",
    };
  }

  const parsed = updateMemberSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "تحقق من البيانات المدخلة.",
    };
  }

  const { id, full_name, slug, role, can_review_facts, is_active, bio } =
    parsed.data;

  // Critical Self-Lockout Protection
  if (id === actor.id) {
    if (role !== "admin") {
      return {
        ok: false,
        error: "لا يمكنك خفض صلاحيات حسابك الخاص أثناء الجلسة الحالية.",
      };
    }
    if (!is_active) {
      return {
        ok: false,
        error: "لا يمكنك تعطيل حسابك الخاص لمنع إقفال غرفة التحرير.",
      };
    }
  }

  const supabase = await createClient();
  const { data: targetProfile } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", id)
    .is("member_removed_at", null)
    .maybeSingle();

  if (!targetProfile) {
    return { ok: false, error: "لم يُعثر على حساب العضو المطلوب." };
  }

  // Last-active-admin safeguard
  if (
    targetProfile.role === "admin" &&
    targetProfile.is_active &&
    (role !== "admin" || !is_active)
  ) {
    const { count } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin")
      .eq("is_active", true)
      .neq("id", id);

    if ((count ?? 0) < 1) {
      return {
        ok: false,
        error: "يجب الإبقاء على مدير نظام نشط واحد على الأقل في غرفة التحرير.",
      };
    }
  }

  const cleanSlug = generateEditorialSlug(slug || full_name);
  const { data: updated, error: updErr } = await supabase
    .from("profiles")
    .update({
      full_name,
      slug: cleanSlug,
      role: role as UserRole,
      can_review_facts,
      is_active,
      bio,
    })
    .eq("id", id)
    .is("member_removed_at", null)
    .select("id")
    .maybeSingle();

  if (updErr) {
    return {
      ok: false,
      error:
        updErr.code === "23505"
          ? "الرابط التعريفي (Slug) مستخدم لحساب آخر."
          : "تعذّر حفظ تعديلات الحساب.",
    };
  }
  if (!updated) return { ok: false, error: "لم يُعثر على حساب العضو المطلوب." };

  await supabase.from("activity_log").insert({
    actor_id: actor.id,
    entity_type: "profile",
    entity_id: id,
    action: "updated",
    metadata: { role, can_review_facts, is_active },
  });

  revalidatePath("/studio/team");
  return { ok: true, userId: id };
}
