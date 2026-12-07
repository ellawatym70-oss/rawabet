"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canManageDemoContent, canManageUsers } from "@/lib/auth/rbac";
import { getCurrentEditorialUser } from "@/lib/auth/session";
import { revalidateEditorialContent } from "@/lib/cache/tags";
import { purgeDemoContent, seedDemoContent, type DemoContentActionResult } from "@/lib/editorial/demo-content";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const settingsSchema = z.object({
  siteNameAr: z.string().trim().min(2, "اسم المنصة بالعربية مطلوب.").max(60),
  siteNameEn: z.string().trim().min(2, "الاسم اللاتيني مطلوب.").max(60),
  taglineAr: z.string().trim().min(2, "الشعار الافتتاحي مطلوب.").max(140),
  articleNumerals: z.enum(["arabic_indic", "western"]),
  studioNumerals: z.enum(["western", "arabic_indic"]),
});

export interface SettingsActionResult {
  ok: boolean;
  error?: string;
}

export async function updateSiteSettingsAction(
  rawInput: z.input<typeof settingsSchema>
): Promise<SettingsActionResult> {
  const actor = await getCurrentEditorialUser();
  if (!actor) {
    return { ok: false, error: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً." };
  }
  if (!canManageUsers(actor)) {
    return {
      ok: false,
      error: "تعديل إعدادات المنصة محصور بمدير النظام فقط.",
    };
  }

  const parsed = settingsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "تحقق من القيم المدخلة.",
    };
  }

  const { siteNameAr, siteNameEn, taglineAr, articleNumerals, studioNumerals } =
    parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("site_settings").upsert(
    [
      {
        key: "site_name",
        value: { ar: siteNameAr, en: siteNameEn },
        updated_by: actor.id,
      },
      {
        key: "tagline",
        value: { ar: taglineAr },
        updated_by: actor.id,
      },
      {
        key: "numeral_style",
        value: { article: articleNumerals, studio: studioNumerals },
        updated_by: actor.id,
      },
    ],
    { onConflict: "key" }
  );

  if (error) {
    return { ok: false, error: "تعذّر حفظ إعدادات المنصة." };
  }

  await supabase.from("activity_log").insert({
    actor_id: actor.id,
    entity_type: "site_settings",
    entity_id: null,
    action: "updated",
    metadata: {
      article_numerals: articleNumerals,
      studio_numerals: studioNumerals,
    },
  });

  revalidateEditorialContent({ affectsSettings: true, affectsFrontpage: true });
  revalidatePath("/studio/settings");
  return { ok: true };
}

function refreshDemoViews() {
  revalidateEditorialContent({
    affectsFrontpage: true,
    affectsArticlesList: true,
    affectsCollections: true,
  });
  revalidatePath("/studio");
  revalidatePath("/studio/articles");
  revalidatePath("/studio/media");
  revalidatePath("/studio/taxonomy");
  revalidatePath("/studio/analytics");
  revalidatePath("/studio/settings");
}

async function runDemoAction(operation: typeof seedDemoContent): Promise<DemoContentActionResult> {
  const actor = await getCurrentEditorialUser();
  if (!actor) return { ok: false, error: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً." };
  if (!canManageDemoContent(actor)) {
    return { ok: false, error: "إدارة محتوى المعاينة متاحة لمدير النظام ورئيس التحرير فقط." };
  }
  if (operation === seedDemoContent && process.env.RAWABET_ENABLE_DEMO_CONTENT !== "1") {
    return { ok: false, error: "إضافة مواد المعاينة متاحة في بيئة اختبار مخصّصة." };
  }

  try {
    const client = operation === seedDemoContent ? createAdminClient() : await createClient();
    return await operation(client, actor.id);
  } finally {
    // Either operation can write some data before returning an error.
    refreshDemoViews();
  }
}

export async function seedDemoEditorialContentAction() {
  return runDemoAction(seedDemoContent);
}

export async function purgeDemoEditorialContentAction() {
  return runDemoAction(purgeDemoContent);
}
