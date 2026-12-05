import { readFile } from "node:fs/promises";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../types/database.ts";
import {
  DEMO_ARTICLE_BLUEPRINTS,
  DEMO_COLLECTION_BLUEPRINT,
  prepareDemoArticleRecord,
} from "./demo-seed.ts";

export interface DemoContentActionResult {
  ok: boolean;
  error?: string;
  seededArticles?: number;
  seededCollections?: number;
  purgedArticles?: number;
  purgedCollections?: number;
  purgedMedia?: number;
}

type DemoClient = SupabaseClient<Database>;

const demoCoverPath = (slug: string) => `demo/${slug}.png`;
const generatedCoverPaths = new Set(DEMO_ARTICLE_BLUEPRINTS.map((article) => demoCoverPath(article.slug)));

export async function seedDemoContent(supabase: DemoClient, actorId: string): Promise<DemoContentActionResult> {
  const [articles, angles, collection] = await Promise.all([
    supabase.from("articles").select("id, slug").eq("is_demo", true),
    supabase.from("angles").select("id, slug"),
    supabase.from("collections").select("id, is_demo")
      .eq("slug", DEMO_COLLECTION_BLUEPRINT.slug).maybeSingle(),
  ]);

  if (articles.error || angles.error || collection.error) {
    return { ok: false, error: "تعذّر فحص بيانات المعاينة. أعد المحاولة." };
  }
  if (collection.data && !collection.data.is_demo) {
    return { ok: false, error: "رابط ملف المعاينة مستخدم في ملف تحريري قائم." };
  }
  const existingDemo = articles.data;
  const existingAngles = angles.data;
  const existingSlugs = new Set((existingDemo ?? []).map((row) => row.slug));
  const missingBlueprints = DEMO_ARTICLE_BLUEPRINTS.filter(
    (bp) => !existingSlugs.has(bp.slug)
  );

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

    let coverMediaId: string | null = null;
    try {
      const filePath = path.join(process.cwd(), "public", "demo", bp.demoCoverFile);
      const buffer = await readFile(filePath);
      const storagePath = demoCoverPath(bp.slug);
      const { data: existingMedia, error: mediaLookupError } = await supabase
        .from("media")
        .select("id, is_demo")
        .eq("storage_path", storagePath)
        .maybeSingle();
      if (mediaLookupError || (existingMedia && !existingMedia.is_demo)) {
        return { ok: false, error: `تعذّر تخصيص صورة غلاف «${bp.title}» للمعاينة.` };
      }
      const { error: uploadErr } = await supabase.storage
        .from("media")
        .upload(storagePath, buffer, {
          contentType: "image/png",
          upsert: true,
        });

      if (!uploadErr) {
        if (existingMedia?.id) {
          coverMediaId = existingMedia.id;
        } else {
          const { data: createdMedia } = await supabase
            .from("media")
            .insert({
              storage_path: storagePath,
              mime_type: "image/png",
              size_bytes: buffer.length,
              width: 1200,
              height: 750,
              alt_text: bp.demoCoverAlt,
              caption: bp.demoCoverCaption,
              credit: bp.demoCoverCredit,
              license: "Pexels License (https://www.pexels.com/license/)",
              focal_x: 0.5,
              focal_y: 0.5,
              is_demo: true,
              uploaded_by: actorId,
            })
            .select("id")
            .single();
          coverMediaId = createdMedia?.id ?? null;
        }
      }
    } catch {
      // A demo article is only created once its cover is available.
      coverMediaId = null;
    }

    if (!coverMediaId) {
      return {
        ok: false,
        error: `تعذّر تجهيز صورة غلاف «${bp.title}». أعد محاولة توليد المعاينة.`,
      };
    }

    const payload = prepareDemoArticleRecord(bp, actorId, publishedIso, coverMediaId);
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

    const { error: authorError } = await supabase.from("article_authors").insert({
      article_id: insertedArticle.id,
      user_id: actorId,
      author_role: "primary",
      sort_order: 0,
    });

    const { error: sourcesError } = await supabase.from("sources").insert([
      ...bp.sources.map((source) => ({ ...source, article_id: insertedArticle.id })),
      {
        article_id: insertedArticle.id,
        kind: "link",
        title: "مصدر صورة الغلاف",
        publisher: bp.demoCoverCredit,
        url: bp.demoCoverSourceUrl,
        note: "صورة توضيحية مستخدمة بترخيص Pexels.",
        sort_order: bp.sources.length,
      },
    ]);

    if (sourcesError || authorError) {
      const { error: rollbackError } = await supabase
        .from("articles")
        .delete()
        .eq("id", insertedArticle.id)
        .eq("is_demo", true);
      return {
        ok: false,
        error: rollbackError
          ? "تعذّر إكمال المادة. احذف محتوى المعاينة من الإعدادات قبل إعادة المحاولة."
          : `تعذّر حفظ بيانات «${bp.title}». أعد محاولة توليد المعاينة.`,
      };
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

  let seededCollectionsCount = 0;
  let collectionId = collection.data?.id;
  if (!collectionId) {
    const { data: createdCol, error } = await supabase
      .from("collections")
      .insert({
        title: DEMO_COLLECTION_BLUEPRINT.title,
        slug: DEMO_COLLECTION_BLUEPRINT.slug,
        intro: DEMO_COLLECTION_BLUEPRINT.intro,
        status: "published",
        is_demo: true,
        created_by: actorId,
      })
      .select("id")
      .single();

    if (error || !createdCol) {
      return { ok: false, error: "تعذّر إنشاء ملف المعاينة. أعد المحاولة." };
    }
    collectionId = createdCol.id;
    seededCollectionsCount = 1;
  }

  const collectionRows = [];
  for (const [index, slug] of DEMO_COLLECTION_BLUEPRINT.articleSlugs.entries()) {
    const articleId = createdSlugToId.get(slug);
    if (!articleId) return { ok: false, error: "تعذّر تحديد مواد ملف المعاينة." };
    collectionRows.push({ collection_id: collectionId, article_id: articleId, sort_order: index });
  }
  const { error: linkError } = await supabase.from("collection_items").upsert(collectionRows, {
    onConflict: "collection_id,article_id",
    ignoreDuplicates: true,
  });
  if (linkError) {
    return { ok: false, error: "تعذّر ربط مواد ملف المعاينة. أعد المحاولة." };
  }

  await supabase.from("activity_log").insert({
    actor_id: actorId,
    entity_type: "demo_content",
    entity_id: null,
    action: "created",
    metadata: {
      seeded_articles: seededArticlesCount,
      seeded_collections: seededCollectionsCount,
    },
  });

  return {
    ok: true,
    seededArticles: seededArticlesCount,
    seededCollections: seededCollectionsCount,
  };
}

export async function purgeDemoContent(supabase: DemoClient, actorId: string): Promise<DemoContentActionResult> {
  const [articles, collections, media] =
    await Promise.all([
      supabase.from("articles").select("id, slug").eq("is_demo", true),
      supabase.from("collections").select("id, slug").eq("is_demo", true),
      supabase.from("media").select("id, storage_path").eq("is_demo", true),
    ]);

  if (articles.error || collections.error || media.error) {
    return { ok: false, error: "تعذّر فحص سجلات المعاينة. أعد المحاولة." };
  }

  const demoArticleIds = articles.data.map((article) => article.id);
  const demoCollectionIds = collections.data.map((collection) => collection.id);
  const demoMediaIds = media.data.map((asset) => asset.id);
  const storage = supabase.storage.from("media");
  const pathsToRemove = new Set(media.data.map((asset) => asset.storage_path).filter(Boolean));
  const existingPaths = new Set<string>();

  if (demoMediaIds.length > 0) {
    const retainedCovers = await supabase.rpc("article_trash_has_media", { media_ids: demoMediaIds });
    if (retainedCovers.error) return { ok: false, error: "تعذّر فحص ارتباط صور المعاينة بالمواد المحذوفة." };
    if (retainedCovers.data) return { ok: false, error: "إحدى صور المعاينة غلاف لمادة في سلة المهملات. استعد المادة وراجع غلافها قبل تنظيف المعاينة." };

    const references = await Promise.all([
      supabase.from("articles").select("id").eq("is_demo", false)
        .in("cover_media_id", demoMediaIds).limit(1),
      supabase.from("collections").select("id").eq("is_demo", false)
        .in("cover_media_id", demoMediaIds).limit(1),
      supabase.from("profiles").select("id").in("avatar_media_id", demoMediaIds).limit(1),
    ]);
    if (references.some(({ error }) => error)) {
      return { ok: false, error: "تعذّر فحص استخدام وسائط المعاينة. أعد المحاولة." };
    }
    if (references.some(({ data }) => data && data.length > 0)) {
      return { ok: false, error: "إحدى صور المعاينة مرتبطة بمحتوى أو ملف شخصي قائم. استبدل الصورة أولاً." };
    }
  }

  // Recover generated covers left by an interrupted upload. Other files in this
  // folder may belong to ordinary content.
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const { data: files, error } = await storage.list("demo", {
      limit: pageSize,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error || !files) {
      return { ok: false, error: "تعذّر فحص ملفات المعاينة في التخزين. أعد المحاولة." };
    }
    for (const file of files) {
      const filePath = `demo/${file.name}`;
      if (!file.id) continue;
      existingPaths.add(filePath);
      if (generatedCoverPaths.has(filePath)) pathsToRemove.add(filePath);
    }
    if (files.length < pageSize) break;
  }
  if (pathsToRemove.size > 0) {
    const { data: ordinaryMedia, error } = await supabase.from("media").select("storage_path")
      .eq("is_demo", false).in("storage_path", [...pathsToRemove]);
    if (error || !ordinaryMedia) {
      return { ok: false, error: "تعذّر التحقق من ملكية ملفات المعاينة. أعد المحاولة." };
    }
    for (const asset of ordinaryMedia) pathsToRemove.delete(asset.storage_path);
  }

  if (demoArticleIds.length > 0) {
    const { error } = await supabase
      .from("frontpage_slots")
      .update({ article_id: null })
      .in("article_id", demoArticleIds);
    if (error) return { ok: false, error: "تعذّر فصل مواد المعاينة عن الصفحة الأولى." };
  }
  if (demoCollectionIds.length > 0) {
    const { error } = await supabase
      .from("frontpage_slots")
      .update({ collection_id: null })
      .in("collection_id", demoCollectionIds);
    if (error) return { ok: false, error: "تعذّر فصل ملفات المعاينة عن الصفحة الأولى." };
  }

  if (demoCollectionIds.length > 0) {
    const { error: colDelErr } = await supabase
      .from("collections")
      .delete()
      .in("id", demoCollectionIds)
      .eq("is_demo", true);
    if (colDelErr) {
      return { ok: false, error: "تعذّر حذف الملفات التجريبية." };
    }
  }

  if (demoArticleIds.length > 0) {
    const { error: artDelErr } = await supabase
      .from("articles")
      .delete()
      .in("id", demoArticleIds)
      .eq("is_demo", true);
    if (artDelErr) {
      return { ok: false, error: "تعذّر حذف المواد التجريبية." };
    }
  }

  // Keep media rows until Storage succeeds so a retry still knows every path.
  if (pathsToRemove.size > 0) {
    const { data: removed, error } = await storage.remove([...pathsToRemove]);
    const removedPaths = new Set(removed?.map((file) => file.name));
    if (error || [...pathsToRemove].some((filePath) => existingPaths.has(filePath) && !removedPaths.has(filePath))) {
      return { ok: false, error: "تعذّر حذف كل ملفات المعاينة من التخزين. أعد محاولة الحذف." };
    }
  }

  if (demoMediaIds.length > 0) {
    const { error: mediaDelErr } = await supabase
      .from("media")
      .delete()
      .in("id", demoMediaIds)
      .eq("is_demo", true);
    if (mediaDelErr) {
      return { ok: false, error: "تعذّر حذف الوسائط التجريبية." };
    }
  }

  await supabase.from("activity_log").insert({
    actor_id: actorId,
    entity_type: "demo_content",
    entity_id: null,
    action: "deleted",
    metadata: {
      purged_articles: demoArticleIds.length,
      purged_collections: demoCollectionIds.length,
      purged_media: demoMediaIds.length,
    },
  });

  return {
    ok: true,
    purgedArticles: demoArticleIds.length,
    purgedCollections: demoCollectionIds.length,
    purgedMedia: demoMediaIds.length,
  };
}
