"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canManageDemoContent, canManageUsers } from "@/lib/auth/rbac";
import { getCurrentEditorialUser } from "@/lib/auth/session";
import { revalidateEditorialContent } from "@/lib/cache/tags";
import {
  DEMO_ARTICLE_BLUEPRINTS,
  DEMO_COLLECTION_BLUEPRINT,
  prepareDemoArticleRecord,
} from "@/lib/editorial/demo-seed";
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

export interface DemoContentActionResult {
  ok: boolean;
  error?: string;
  seededArticles?: number;
  seededCollections?: number;
  purgedArticles?: number;
  purgedCollections?: number;
  purgedMedia?: number;
}

export async function seedDemoEditorialContentAction(): Promise<DemoContentActionResult> {
  const actor = await getCurrentEditorialUser();
  if (!actor) {
    return { ok: false, error: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً." };
  }
  if (!canManageDemoContent(actor)) {
    return {
      ok: false,
      error: "إدارة محتوى المعاينة التجريبي متاحة لمدير النظام ورئيس التحرير فقط.",
    };
  }

  const supabase = await createClient();

  const [{ data: existingDemo }, { data: existingAngles }] = await Promise.all([
    supabase.from("articles").select("id, slug").eq("is_demo", true),
    supabase.from("angles").select("id, slug"),
  ]);

  const existingSlugs = new Set((existingDemo ?? []).map((row) => row.slug));
  const missingBlueprints = DEMO_ARTICLE_BLUEPRINTS.filter(
    (bp) => !existingSlugs.has(bp.slug)
  );

  if (missingBlueprints.length === 0 && (existingDemo ?? []).length > 0) {
    return {
      ok: false,
      error:
        "المواد التجريبية الست موجودة بالفعل. احذف البيانات التجريبية أولاً إذا أردت إعادة توليدها.",
    };
  }

  const angleIdBySlug = new Map(
    (existingAngles ?? []).map((a) => [a.slug, a.id])
  );
  const firstAngleId = (existingAngles ?? [])[0]?.id ?? null;

  const createdSlugToId = new Map<string, string>(
    (existingDemo ?? []).map((row) => [row.slug, row.id])
  );

  let seededArticlesCount = 0;
  const baseTime = Date.now();

  for (let idx = 0; idx < missingBlueprints.length; idx++) {
    const bp = missingBlueprints[idx];
    if (!bp) continue;

    // Space out published_at by 1 hour per item for deterministic chronological order
    const publishedIso = new Date(
      baseTime - (missingBlueprints.length - idx) * 3_600_000
    ).toISOString();

    const payload = prepareDemoArticleRecord(bp, actor.id, publishedIso);
    const { data: insertedArticle, error: insertErr } = await supabase
      .from("articles")
      .insert(payload)
      .select("id, slug")
      .single();

    if (insertErr || !insertedArticle) {
      return {
        ok: false,
        error: `تعذّر إنشاء المادة التجريبية «${bp.title}»: ${insertErr?.message ?? "خطأ غير متوقع"}`,
      };
    }

    createdSlugToId.set(insertedArticle.slug, insertedArticle.id);
    seededArticlesCount += 1;

    await supabase.from("article_authors").insert({
      article_id: insertedArticle.id,
      user_id: actor.id,
      author_role: "primary",
      sort_order: 0,
    });

    if (bp.sources.length > 0) {
      await supabase.from("sources").insert(
        bp.sources.map((src, sIdx) => ({
          article_id: insertedArticle.id,
          kind: src.kind,
          title: src.title,
          publisher: src.publisher,
          url: src.url,
          published_date: src.published_date,
          note: src.note,
          sort_order: sIdx,
        }))
      );
    }

    const chosenAngleId =
      (bp.preferredAngleSlug ? angleIdBySlug.get(bp.preferredAngleSlug) : null) ??
      firstAngleId;
    if (chosenAngleId) {
      await supabase.from("article_angles").insert({
        article_id: insertedArticle.id,
        angle_id: chosenAngleId,
      });
    }
  }

  // Ensure demo collection exists
  let seededCollectionsCount = 0;
  const { data: existingDemoCol } = await supabase
    .from("collections")
    .select("id")
    .eq("slug", DEMO_COLLECTION_BLUEPRINT.slug)
    .maybeSingle();

  if (!existingDemoCol) {
    const { data: createdCol } = await supabase
      .from("collections")
      .insert({
        title: DEMO_COLLECTION_BLUEPRINT.title,
        slug: DEMO_COLLECTION_BLUEPRINT.slug,
        intro: DEMO_COLLECTION_BLUEPRINT.intro,
        status: "published",
        is_demo: true,
        created_by: actor.id,
      })
      .select("id")
      .single();

    if (createdCol) {
      seededCollectionsCount = 1;
      const collectionRows = DEMO_COLLECTION_BLUEPRINT.articleSlugs
        .map((slug, orderIdx) => {
          const artId = createdSlugToId.get(slug);
          return artId
            ? {
                collection_id: createdCol.id,
                article_id: artId,
                sort_order: orderIdx,
              }
            : null;
        })
        .filter(
          (row): row is { collection_id: string; article_id: string; sort_order: number } =>
            row !== null
        );

      if (collectionRows.length > 0) {
        await supabase.from("collection_items").insert(collectionRows);
      }
    }
  }

  await supabase.from("activity_log").insert({
    actor_id: actor.id,
    entity_type: "demo_content",
    entity_id: null,
    action: "created",
    metadata: {
      seeded_articles: seededArticlesCount,
      seeded_collections: seededCollectionsCount,
    },
  });

  revalidateEditorialContent({
    affectsFrontpage: true,
    affectsArticlesList: true,
    affectsCollections: true,
  });
  revalidatePath("/studio");
  revalidatePath("/studio/articles");
  revalidatePath("/studio/taxonomy");
  revalidatePath("/studio/analytics");
  revalidatePath("/studio/settings");

  return {
    ok: true,
    seededArticles: seededArticlesCount,
    seededCollections: seededCollectionsCount,
  };
}

export async function purgeDemoEditorialContentAction(): Promise<DemoContentActionResult> {
  const actor = await getCurrentEditorialUser();
  if (!actor) {
    return { ok: false, error: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً." };
  }
  if (!canManageDemoContent(actor)) {
    return {
      ok: false,
      error: "حذف البيانات التجريبية متاح لمدير النظام ورئيس التحرير فقط.",
    };
  }

  const supabase = await createClient();

  const [{ data: demoArticles }, { data: demoCollections }, { data: demoMedia }] =
    await Promise.all([
      supabase.from("articles").select("id, slug").eq("is_demo", true),
      supabase.from("collections").select("id, slug").eq("is_demo", true),
      supabase.from("media").select("id, storage_path").eq("is_demo", true),
    ]);

  const demoArticleIds = (demoArticles ?? []).map((a) => a.id);
  const demoCollectionIds = (demoCollections ?? []).map((c) => c.id);
  const demoMediaIds = (demoMedia ?? []).map((m) => m.id);

  // Detach any frontpage_slots referencing demo rows before deletion
  if (demoArticleIds.length > 0) {
    await supabase
      .from("frontpage_slots")
      .update({ article_id: null })
      .in("article_id", demoArticleIds);
  }
  if (demoCollectionIds.length > 0) {
    await supabase
      .from("frontpage_slots")
      .update({ collection_id: null })
      .in("collection_id", demoCollectionIds);
  }

  if (demoCollectionIds.length > 0) {
    const { error: colDelErr } = await supabase
      .from("collections")
      .delete()
      .eq("is_demo", true);
    if (colDelErr) {
      return { ok: false, error: "تعذّر حذف الملفات التجريبية." };
    }
  }

  if (demoArticleIds.length > 0) {
    const { error: artDelErr } = await supabase
      .from("articles")
      .delete()
      .eq("is_demo", true);
    if (artDelErr) {
      return { ok: false, error: "تعذّر حذف المواد التجريبية." };
    }
  }

  if (demoMediaIds.length > 0) {
    const { error: mediaDelErr } = await supabase
      .from("media")
      .delete()
      .eq("is_demo", true);
    if (mediaDelErr) {
      return { ok: false, error: "تعذّر حذف الوسائط التجريبية." };
    }
  }

  await supabase.from("activity_log").insert({
    actor_id: actor.id,
    entity_type: "demo_content",
    entity_id: null,
    action: "deleted",
    metadata: {
      purged_articles: demoArticleIds.length,
      purged_collections: demoCollectionIds.length,
      purged_media: demoMediaIds.length,
    },
  });

  revalidateEditorialContent({
    affectsFrontpage: true,
    affectsArticlesList: true,
    affectsCollections: true,
  });
  revalidatePath("/studio");
  revalidatePath("/studio/articles");
  revalidatePath("/studio/taxonomy");
  revalidatePath("/studio/analytics");
  revalidatePath("/studio/settings");

  return {
    ok: true,
    purgedArticles: demoArticleIds.length,
    purgedCollections: demoCollectionIds.length,
    purgedMedia: demoMediaIds.length,
  };
}
