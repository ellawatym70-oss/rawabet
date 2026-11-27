"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  canManageFrontpage,
  canManageTaxonomyAndCollections,
} from "@/lib/auth/rbac";
import { getCurrentEditorialUser } from "@/lib/auth/session";
import { revalidateEditorialContent } from "@/lib/cache/tags";
import { generateEditorialSlug } from "@/lib/editorial/helpers";
import { createClient } from "@/lib/supabase/server";

export interface TaxonomyActionResult {
  ok: boolean;
  error?: string;
  id?: string;
  slug?: string;
}

const slotKeySchema = z.enum([
  "hero",
  "triad_1",
  "triad_2",
  "triad_3",
  "featured_collection",
  "featured_investigation",
]);

const frontpageSlotsSchema = z.object({
  slots: z.array(
    z.object({
      slot_key: slotKeySchema,
      article_id: z.uuid().nullable(),
      collection_id: z.uuid().nullable(),
    })
  ),
});

export async function updateFrontpageSlotsAction(
  rawInput: z.input<typeof frontpageSlotsSchema>
): Promise<TaxonomyActionResult> {
  const profile = await getCurrentEditorialUser();
  if (!profile) {
    return { ok: false, error: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً." };
  }
  if (!canManageFrontpage(profile)) {
    return { ok: false, error: "ليست لديك صلاحية تعديل تنسيق الصفحة الأولى." };
  }

  const parsed = frontpageSlotsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: "بيانات خانات الصفحة الأولى غير صالحة." };
  }

  const slots = parsed.data.slots;
  for (const s of slots) {
    if (s.slot_key === "featured_collection" && s.article_id !== null) {
      return {
        ok: false,
        error: "خانة الملف المختار تقبل ملفاً صحفياً فقط لا مادة مفردة.",
      };
    }
    if (s.slot_key !== "featured_collection" && s.collection_id !== null) {
      return {
        ok: false,
        error: "خانة المقال المختار تقبل مادة منشورة فقط لا ملفاً.",
      };
    }
  }

  // Prevent repeating the exact same article inside hero + triad_1..3
  const primarySlots = slots.filter(
    (s) =>
      s.slot_key === "hero" ||
      s.slot_key === "triad_1" ||
      s.slot_key === "triad_2" ||
      s.slot_key === "triad_3"
  );
  const seenPrimaryIds = new Set<string>();
  for (const s of primarySlots) {
    if (!s.article_id) continue;
    if (seenPrimaryIds.has(s.article_id)) {
      return {
        ok: false,
        error: "لا يمكن تكرار نفس المادة في البطاقة الرئيسية وثلاثي الواجهة معاً.",
      };
    }
    seenPrimaryIds.add(s.article_id);
  }

  const supabase = await createClient();

  const referencedArticleIds = Array.from(
    new Set(
      slots.map((s) => s.article_id).filter((v): v is string => Boolean(v))
    )
  );
  const referencedCollectionIds = Array.from(
    new Set(
      slots.map((s) => s.collection_id).filter((v): v is string => Boolean(v))
    )
  );

  if (referencedArticleIds.length > 0) {
    const { data: pubArticles, error: artErr } = await supabase
      .from("articles")
      .select("id, status")
      .in("id", referencedArticleIds);
    if (artErr) {
      return { ok: false, error: "تعذّر التحقق من المواد المختارة." };
    }
    const pubSet = new Set(
      (pubArticles ?? [])
        .filter((a) => a.status === "published")
        .map((a) => a.id)
    );
    for (const id of referencedArticleIds) {
      if (!pubSet.has(id)) {
        return {
          ok: false,
          error: "يجب أن تكون جميع المواد المعيّنة على الصفحة الأولى منشورة بالفعل.",
        };
      }
    }
  }

  if (referencedCollectionIds.length > 0) {
    const { data: pubCols, error: colErr } = await supabase
      .from("collections")
      .select("id, status")
      .in("id", referencedCollectionIds);
    if (colErr) {
      return { ok: false, error: "تعذّر التحقق من الملف المختار." };
    }
    const pubColSet = new Set(
      (pubCols ?? []).filter((c) => c.status === "published").map((c) => c.id)
    );
    for (const id of referencedCollectionIds) {
      if (!pubColSet.has(id)) {
        return {
          ok: false,
          error: "الملف المعروض على الصفحة الأولى يجب أن يكون بحالة منشور.",
        };
      }
    }
  }

  const { error: upsertErr } = await supabase.from("frontpage_slots").upsert(
    slots.map((s) => ({
      slot_key: s.slot_key,
      article_id: s.article_id,
      collection_id: s.collection_id,
      updated_by: profile.id,
    })),
    { onConflict: "slot_key" }
  );

  if (upsertErr) {
    return { ok: false, error: "تعذّر حفظ تنسيق الصفحة الأولى." };
  }

  await supabase.from("activity_log").insert({
    actor_id: profile.id,
    entity_type: "frontpage",
    entity_id: null,
    action: "updated",
    metadata: {
      assigned_articles: referencedArticleIds.length,
      assigned_collections: referencedCollectionIds.length,
    },
  });

  revalidateEditorialContent({
    affectsFrontpage: true,
    affectsArticlesList: true,
    affectsCollections: true,
  });
  revalidatePath("/studio/taxonomy");
  return { ok: true };
}

const collectionSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(3, "عنوان الملف يجب ألا يقل عن 3 أحرف.").max(160),
  slug: z.string().trim().max(100).optional(),
  intro: z.string().trim().max(2000).default(""),
  status: z.enum(["draft", "published", "archived"]),
  cover_media_id: z.uuid().nullable().default(null),
  itemArticleIds: z.array(z.uuid()).default([]),
});

export async function upsertCollectionAction(
  rawInput: z.input<typeof collectionSchema>
): Promise<TaxonomyActionResult> {
  const profile = await getCurrentEditorialUser();
  if (!profile) {
    return { ok: false, error: "انتهت الجلسة." };
  }
  if (!canManageTaxonomyAndCollections(profile)) {
    return { ok: false, error: "ليست لديك صلاحية إدارة الملفات." };
  }

  const parsed = collectionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "تحقق من بيانات الملف.",
    };
  }

  const { id, title, slug, intro, status, cover_media_id, itemArticleIds } =
    parsed.data;

  if (status === "published" && intro.trim().length < 10) {
    return {
      ok: false,
      error: "أضف مقدمة واضحة (10 أحرف على الأقل) قبل نشر الملف.",
    };
  }

  const cleanSlug = generateEditorialSlug(slug || title);
  const supabase = await createClient();

  let collectionId = id ?? null;
  let existingPublishedAt: string | null = null;

  if (collectionId) {
    const { data: existing } = await supabase
      .from("collections")
      .select("id, published_at")
      .eq("id", collectionId)
      .maybeSingle();
    if (!existing) {
      return { ok: false, error: "لم يُعثر على الملف المطلوب." };
    }
    existingPublishedAt = existing.published_at;
  }

  const publishedAt =
    status === "published"
      ? existingPublishedAt ?? new Date().toISOString()
      : existingPublishedAt;

  if (collectionId) {
    const { error } = await supabase
      .from("collections")
      .update({
        title,
        slug: cleanSlug,
        intro,
        status,
        cover_media_id,
        published_at: publishedAt,
      })
      .eq("id", collectionId);
    if (error) {
      if (error.code === "23505") {
        return { ok: false, error: "هذا الرابط الدائم للملف مستخدم بالفعل." };
      }
      return { ok: false, error: "تعذّر تحديث بيانات الملف." };
    }
  } else {
    const { data: created, error } = await supabase
      .from("collections")
      .insert({
        title,
        slug: cleanSlug,
        intro,
        status,
        cover_media_id,
        published_at: publishedAt,
        created_by: profile.id,
      })
      .select("id")
      .single();
    if (error || !created) {
      if (error?.code === "23505") {
        return { ok: false, error: "هذا الرابط الدائم للملف مستخدم بالفعل." };
      }
      return { ok: false, error: "تعذّر إنشاء الملف." };
    }
    collectionId = created.id;
  }

  // Sync ordered collection_items cleanly
  const uniqueArticleIds = Array.from(new Set(itemArticleIds));
  const { error: delErr } = await supabase
    .from("collection_items")
    .delete()
    .eq("collection_id", collectionId);
  if (delErr) {
    return { ok: false, error: "تعذّر تحديث مواد الملف." };
  }

  if (uniqueArticleIds.length > 0) {
    const { error: insErr } = await supabase.from("collection_items").insert(
      uniqueArticleIds.map((articleId, idx) => ({
        collection_id: collectionId,
        article_id: articleId,
        sort_order: idx,
      }))
    );
    if (insErr) {
      return { ok: false, error: "تعذّر حفظ ترتيب مواد الملف." };
    }
  }

  await supabase.from("activity_log").insert({
    actor_id: profile.id,
    entity_type: "collection",
    entity_id: collectionId,
    action: id ? "updated" : "created",
    metadata: { status, item_count: uniqueArticleIds.length },
  });

  revalidateEditorialContent({
    affectsFrontpage: true,
    affectsCollections: true,
  });
  revalidatePath("/studio/taxonomy");
  return { ok: true, id: collectionId, slug: cleanSlug };
}

export async function deleteCollectionAction(
  rawId: string
): Promise<TaxonomyActionResult> {
  const profile = await getCurrentEditorialUser();
  if (!profile) {
    return { ok: false, error: "انتهت الجلسة." };
  }
  if (!canManageTaxonomyAndCollections(profile)) {
    return { ok: false, error: "ليست لديك صلاحية حذف الملفات." };
  }

  const parsedId = z.uuid().safeParse(rawId);
  if (!parsedId.success) {
    return { ok: false, error: "معرّف الملف غير صالح." };
  }

  const supabase = await createClient();
  const { data: slotted } = await supabase
    .from("frontpage_slots")
    .select("slot_key")
    .eq("collection_id", parsedId.data);

  if (slotted && slotted.length > 0) {
    return {
      ok: false,
      error: "أزل هذا الملف من تنسيق الصفحة الأولى أولاً قبل الحذف.",
    };
  }

  const { error } = await supabase
    .from("collections")
    .delete()
    .eq("id", parsedId.data);

  if (error) {
    return { ok: false, error: "تعذّر حذف الملف." };
  }

  await supabase.from("activity_log").insert({
    actor_id: profile.id,
    entity_type: "collection",
    entity_id: parsedId.data,
    action: "deleted",
    metadata: {},
  });

  revalidateEditorialContent({
    affectsFrontpage: true,
    affectsCollections: true,
  });
  revalidatePath("/studio/taxonomy");
  return { ok: true };
}

const axisSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(2, "اسم المحور مطلوب.").max(80),
  slug: z.string().trim().max(90).optional(),
  description: z.string().trim().max(500).default(""),
  sort_order: z.number().int().min(0).max(999).default(0),
});

export async function saveAxisAction(
  rawInput: z.input<typeof axisSchema>
): Promise<TaxonomyActionResult> {
  const profile = await getCurrentEditorialUser();
  if (!profile) return { ok: false, error: "انتهت الجلسة." };
  if (!canManageTaxonomyAndCollections(profile)) {
    return { ok: false, error: "ليست لديك صلاحية إدارة المحاور." };
  }

  const parsed = axisSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "تحقق من بيانات المحور.",
    };
  }

  const { id, name, slug, description, sort_order } = parsed.data;
  const cleanSlug = generateEditorialSlug(slug || name);
  const supabase = await createClient();

  if (id) {
    const { error } = await supabase
      .from("axes")
      .update({ name, slug: cleanSlug, description, sort_order })
      .eq("id", id);
    if (error) {
      return {
        ok: false,
        error:
          error.code === "23505"
            ? "الاسم أو الرابط الدائم للمحور مسجّل مسبقاً."
            : "تعذّر تحديث المحور.",
      };
    }
    await supabase.from("activity_log").insert({
      actor_id: profile.id,
      entity_type: "taxonomy",
      entity_id: id,
      action: "updated",
      metadata: { kind: "axis", slug: cleanSlug },
    });
    revalidateEditorialContent({
      affectsTaxonomy: true,
      affectsFrontpage: true,
      axisSlugs: [cleanSlug],
    });
    revalidatePath("/studio/taxonomy");
    return { ok: true, id, slug: cleanSlug };
  }

  const { data: created, error } = await supabase
    .from("axes")
    .insert({ name, slug: cleanSlug, description, sort_order })
    .select("id")
    .single();
  if (error || !created) {
    return {
      ok: false,
      error:
        error?.code === "23505"
          ? "الاسم أو الرابط الدائم للمحور مسجّل مسبقاً."
          : "تعذّر إضافة المحور.",
    };
  }

  await supabase.from("activity_log").insert({
    actor_id: profile.id,
    entity_type: "taxonomy",
    entity_id: created.id,
    action: "created",
    metadata: { kind: "axis", slug: cleanSlug },
  });

  revalidateEditorialContent({
    affectsTaxonomy: true,
    affectsFrontpage: true,
    axisSlugs: [cleanSlug],
  });
  revalidatePath("/studio/taxonomy");
  return { ok: true, id: created.id, slug: cleanSlug };
}

const angleSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(2, "اسم الزاوية مطلوب.").max(80),
  slug: z.string().trim().max(90).optional(),
  sort_order: z.number().int().min(0).max(999).default(0),
});

export async function saveAngleAction(
  rawInput: z.input<typeof angleSchema>
): Promise<TaxonomyActionResult> {
  const profile = await getCurrentEditorialUser();
  if (!profile) return { ok: false, error: "انتهت الجلسة." };
  if (!canManageTaxonomyAndCollections(profile)) {
    return { ok: false, error: "ليست لديك صلاحية إدارة الزوايا." };
  }

  const parsed = angleSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "تحقق من بيانات الزاوية.",
    };
  }

  const { id, name, slug, sort_order } = parsed.data;
  const cleanSlug = generateEditorialSlug(slug || name);
  const supabase = await createClient();

  if (id) {
    const { error } = await supabase
      .from("angles")
      .update({ name, slug: cleanSlug, sort_order })
      .eq("id", id);
    if (error) {
      return {
        ok: false,
        error:
          error.code === "23505"
            ? "الاسم أو الرابط الدائم للزاوية مستخدم بالفعل."
            : "تعذّر تحديث الزاوية.",
      };
    }
    revalidateEditorialContent({ affectsTaxonomy: true });
    revalidatePath("/studio/taxonomy");
    return { ok: true, id, slug: cleanSlug };
  }

  const { data: created, error } = await supabase
    .from("angles")
    .insert({ name, slug: cleanSlug, sort_order })
    .select("id")
    .single();
  if (error || !created) {
    return {
      ok: false,
      error:
        error?.code === "23505"
          ? "الاسم أو الرابط الدائم للزاوية مستخدم بالفعل."
          : "تعذّر إضافة الزاوية.",
    };
  }

  revalidateEditorialContent({ affectsTaxonomy: true });
  revalidatePath("/studio/taxonomy");
  return { ok: true, id: created.id, slug: cleanSlug };
}

export async function deleteAngleAction(
  rawId: string
): Promise<TaxonomyActionResult> {
  const profile = await getCurrentEditorialUser();
  if (!profile) return { ok: false, error: "انتهت الجلسة." };
  if (!canManageTaxonomyAndCollections(profile)) {
    return { ok: false, error: "ليست لديك صلاحية حذف الزوايا." };
  }
  const parsed = z.uuid().safeParse(rawId);
  if (!parsed.success) return { ok: false, error: "معرّف غير صالح." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("angles")
    .delete()
    .eq("id", parsed.data);
  if (error) return { ok: false, error: "تعذّر حذف الزاوية." };

  revalidateEditorialContent({ affectsTaxonomy: true });
  revalidatePath("/studio/taxonomy");
  return { ok: true };
}

const tagSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(2, "اسم الوسم مطلوب.").max(60),
  slug: z.string().trim().max(80).optional(),
});

export async function saveTagAction(
  rawInput: z.input<typeof tagSchema>
): Promise<TaxonomyActionResult> {
  const profile = await getCurrentEditorialUser();
  if (!profile) return { ok: false, error: "انتهت الجلسة." };
  if (!canManageTaxonomyAndCollections(profile)) {
    return { ok: false, error: "ليست لديك صلاحية إدارة الوسوم." };
  }

  const parsed = tagSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "تحقق من اسم الوسم.",
    };
  }

  const { id, name, slug } = parsed.data;
  const cleanSlug = generateEditorialSlug(slug || name);
  const supabase = await createClient();

  if (id) {
    const { error } = await supabase
      .from("tags")
      .update({ name, slug: cleanSlug })
      .eq("id", id);
    if (error) {
      return {
        ok: false,
        error:
          error.code === "23505"
            ? "الوسم أو رابطه الدائم موجود بالفعل."
            : "تعذّر تحديث الوسم.",
      };
    }
    revalidateEditorialContent({ affectsTaxonomy: true });
    revalidatePath("/studio/taxonomy");
    return { ok: true, id, slug: cleanSlug };
  }

  const { data: created, error } = await supabase
    .from("tags")
    .insert({ name, slug: cleanSlug })
    .select("id")
    .single();
  if (error || !created) {
    return {
      ok: false,
      error:
        error?.code === "23505"
          ? "الوسم أو رابطه الدائم موجود بالفعل."
          : "تعذّر إضافة الوسم.",
    };
  }

  revalidateEditorialContent({ affectsTaxonomy: true });
  revalidatePath("/studio/taxonomy");
  return { ok: true, id: created.id, slug: cleanSlug };
}

export async function deleteTagAction(
  rawId: string
): Promise<TaxonomyActionResult> {
  const profile = await getCurrentEditorialUser();
  if (!profile) return { ok: false, error: "انتهت الجلسة." };
  if (!canManageTaxonomyAndCollections(profile)) {
    return { ok: false, error: "ليست لديك صلاحية حذف الوسوم." };
  }
  const parsed = z.uuid().safeParse(rawId);
  if (!parsed.success) return { ok: false, error: "معرّف غير صالح." };

  const supabase = await createClient();
  const { error } = await supabase.from("tags").delete().eq("id", parsed.data);
  if (error) return { ok: false, error: "تعذّر حذف الوسم." };

  revalidateEditorialContent({ affectsTaxonomy: true });
  revalidatePath("/studio/taxonomy");
  return { ok: true };
}
