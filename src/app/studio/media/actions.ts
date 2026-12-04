"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canDeleteMedia, canEditMedia } from "@/lib/auth/rbac";
import { getCurrentEditorialUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const updateMediaSchema = z.object({
  id: z.uuid("معرّف الصورة غير صالح."),
  alt_text: z
    .string()
    .trim()
    .min(1, "الوصف البديل (Alt Text) إلزامي قبل حفظ التعديلات.")
    .max(500, "الوصف البديل طويل جداً."),
  caption: z.string().trim().min(1, "أضف تعليقاً أسفل الصورة.").max(1000, "التعليق طويل جداً."),
  credit: z.string().trim().min(1, "أضف اسم المصوّر أو مصدر الصورة.").max(300, "اسم المصدر طويل جداً."),
  license: z.string().trim().min(1, "حدّد ترخيص استخدام الصورة.").max(300, "الترخيص طويل جداً."),
  focal_x: z.number().min(0).max(1),
  focal_y: z.number().min(0).max(1),
});

export interface MediaActionResult<T = unknown> {
  ok: boolean;
  error?: string;
  data?: T;
}

export async function updateMediaMetadataAction(
  input: z.infer<typeof updateMediaSchema>
): Promise<MediaActionResult> {
  const profile = await getCurrentEditorialUser();
  if (!profile) {
    return { ok: false, error: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً." };
  }

  const parsed = updateMediaSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "تحقق من البيانات المدخلة.",
    };
  }

  const payload = parsed.data;
  const supabase = await createClient();

  const { data: existing, error: fetchError } = await supabase
    .from("media")
    .select("id, uploaded_by")
    .eq("id", payload.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { ok: false, error: "لم يُعثر على ملف الصورة المطلوب." };
  }

  if (!canEditMedia(profile, existing.uploaded_by)) {
    return { ok: false, error: "لا تملك صلاحية تعديل بيانات هذه الصورة." };
  }

  const { data: updated, error: updateError } = await supabase
    .from("media")
    .update({
      alt_text: payload.alt_text,
      caption: payload.caption,
      credit: payload.credit,
      license: payload.license,
      focal_x: payload.focal_x,
      focal_y: payload.focal_y,
    })
    .eq("id", payload.id)
    .select(
      "id, storage_path, mime_type, size_bytes, width, height, alt_text, caption, credit, license, focal_x, focal_y, uploaded_by, created_at, updated_at"
    )
    .single();

  if (updateError || !updated) {
    return { ok: false, error: "تعذّر حفظ تعديلات الصورة. حاول مرة أخرى." };
  }

  revalidatePath("/studio/media");
  return { ok: true, data: updated };
}

export async function deleteMediaAssetAction(
  mediaId: string
): Promise<MediaActionResult> {
  const profile = await getCurrentEditorialUser();
  if (!profile) {
    return { ok: false, error: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً." };
  }

  const idCheck = z.uuid().safeParse(mediaId);
  if (!idCheck.success) {
    return { ok: false, error: "معرّف الصورة غير صالح." };
  }

  const supabase = await createClient();

  const { data: existing, error: fetchError } = await supabase
    .from("media")
    .select("id, storage_path, uploaded_by")
    .eq("id", mediaId)
    .maybeSingle();

  if (fetchError || !existing) {
    return { ok: false, error: "لم يُعثر على ملف الصورة المطلوب." };
  }

  if (!canDeleteMedia(profile, existing.uploaded_by)) {
    return { ok: false, error: "لا تملك صلاحية حذف هذه الصورة." };
  }

  // Protect against removing media actively used as cover or avatar
  const [articleCoverRef, collectionCoverRef, profileAvatarRef] =
    await Promise.all([
      supabase
        .from("articles")
        .select("id, title")
        .eq("cover_media_id", mediaId)
        .limit(1),
      supabase
        .from("collections")
        .select("id, title")
        .eq("cover_media_id", mediaId)
        .limit(1),
      supabase
        .from("profiles")
        .select("id, full_name")
        .eq("avatar_media_id", mediaId)
        .limit(1),
    ]);

  if ((articleCoverRef.data?.length ?? 0) > 0) {
    return {
      ok: false,
      error: `هذه الصورة مستخدمة حالياً كغلاف للمادة «${articleCoverRef.data?.[0]?.title ?? ""}». استبدل الغلاف أولاً قبل الحذف.`,
    };
  }

  if ((collectionCoverRef.data?.length ?? 0) > 0) {
    return {
      ok: false,
      error: `هذه الصورة مستخدمة حالياً كغلاف لملف «${collectionCoverRef.data?.[0]?.title ?? ""}». أزل ارتباطها أولاً قبل الحذف.`,
    };
  }

  if ((profileAvatarRef.data?.length ?? 0) > 0) {
    return {
      ok: false,
      error: "هذه الصورة مستخدمة كصورة شخصية لأحد الكتّاب ولا يمكن حذفها الآن.",
    };
  }

  const { data: deletedRow, error: deleteError } = await supabase
    .from("media")
    .delete()
    .eq("id", mediaId)
    .select("id")
    .maybeSingle();

  if (deleteError || !deletedRow) {
    return {
      ok: false,
      error: "تعذّر حذف الصورة من قاعدة البيانات. تحقق من الصلاحيات وحاول مجدداً.",
    };
  }

  await supabase.storage.from("media").remove([existing.storage_path]);
  revalidatePath("/studio/media");
  return { ok: true };
}
