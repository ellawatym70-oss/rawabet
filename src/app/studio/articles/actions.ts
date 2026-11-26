"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canCreateArticle, canEditArticle } from "@/lib/auth/rbac";
import { getCurrentEditorialUser } from "@/lib/auth/session";
import { revalidateEditorialContent } from "@/lib/cache/tags";
import {
  calculateReadingTimeMinutes,
  extractPlainTextFromTipTap,
  generateEditorialSlug,
} from "@/lib/editorial/helpers";
import type { ArticleSourceInput } from "@/lib/editorial/types";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

const articleTypeSchema = z.enum([
  "news",
  "article",
  "investigation",
  "interview",
  "story",
  "data_report",
]);

const sourceKindSchema = z.enum([
  "study",
  "document",
  "interview",
  "link",
  "data",
]);

function normalizeOptionalHttpUrl(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

const sourceInputSchema = z.object({
  id: z.uuid().optional(),
  kind: sourceKindSchema.default("link"),
  title: z.string().trim().max(400),
  publisher: z.string().trim().max(300).default(""),
  url: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((val) => val ?? null),
  published_date: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((val) => (val && /^\d{4}-\d{2}-\d{2}$/.test(val) ? val : null)),
  note: z.string().trim().max(1000).default(""),
  sort_order: z.number().int().min(0).default(0),
});

const draftPayloadSchema = z.object({
  id: z.uuid().optional(),
  expectedVersion: z.number().int().min(1).optional(),
  type: articleTypeSchema.default("article"),
  title: z
    .string()
    .trim()
    .min(1, "عنوان المادة مطلوب قبل الحفظ.")
    .max(300, "عنوان المادة طويل جداً."),
  subtitle: z.string().trim().max(600).default(""),
  excerpt: z.string().trim().max(1200).default(""),
  slug: z.string().trim().max(120).default(""),
  content_json: z.record(z.string(), z.unknown()).default({
    type: "doc",
    content: [{ type: "paragraph" }],
  }),
  cover_media_id: z.uuid().nullable().default(null),
  type_data: z.record(z.string(), z.unknown()).default({}),
  seo_meta: z
    .object({
      meta_title: z.string().trim().max(200).optional(),
      meta_description: z.string().trim().max(400).optional(),
    })
    .default({}),
  axisIds: z.array(z.uuid()).default([]),
  angleIds: z.array(z.uuid()).default([]),
  tags: z.array(z.string().trim().min(1).max(80)).default([]),
  sources: z.array(sourceInputSchema).default([]),
});

export type SaveArticleInput = z.input<typeof draftPayloadSchema>;

export interface SaveArticleResult {
  ok: boolean;
  code?:
    | "UNAUTHENTICATED"
    | "FORBIDDEN"
    | "VALIDATION"
    | "NOT_FOUND"
    | "CONFLICT"
    | "SLUG_CONFLICT"
    | "ERROR";
  error?: string;
  currentVersion?: number;
  articleId?: string;
  version?: number;
  slug?: string;
  updatedAt?: string;
  readingTimeMin?: number;
  savedSources?: ArticleSourceInput[];
}

function sanitizeTypeData(raw: Record<string, unknown>): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string" && v.trim().length > 0) {
      clean[k] = v.trim();
    }
  }
  return clean;
}

function sanitizeSeoMeta(raw: {
  meta_title?: string;
  meta_description?: string;
}): Record<string, string> {
  const clean: Record<string, string> = {};
  if (raw.meta_title?.trim()) clean.meta_title = raw.meta_title.trim();
  if (raw.meta_description?.trim()) {
    clean.meta_description = raw.meta_description.trim();
  }
  return clean;
}

async function syncArticleRelations(
  supabase: Awaited<ReturnType<typeof createClient>>,
  articleId: string,
  axisIds: string[],
  angleIds: string[],
  tagNames: string[],
  sources: z.infer<typeof sourceInputSchema>[]
): Promise<{ ok: boolean; savedSources: ArticleSourceInput[]; error?: string }> {
  // 1. Axes
  const uniqueAxes = Array.from(new Set(axisIds));
  const { error: delAxesErr } = await supabase
    .from("article_axes")
    .delete()
    .eq("article_id", articleId);
  if (delAxesErr) {
    return { ok: false, savedSources: [], error: "تعذّر تحديث محاور المادة." };
  }
  if (uniqueAxes.length > 0) {
    const { error: insAxesErr } = await supabase.from("article_axes").insert(
      uniqueAxes.map((axisId) => ({
        article_id: articleId,
        axis_id: axisId,
      }))
    );
    if (insAxesErr) {
      return { ok: false, savedSources: [], error: "تعذّر حفظ محاور المادة." };
    }
  }

  // 2. Angles
  const uniqueAngles = Array.from(new Set(angleIds));
  const { error: delAnglesErr } = await supabase
    .from("article_angles")
    .delete()
    .eq("article_id", articleId);
  if (delAnglesErr) {
    return { ok: false, savedSources: [], error: "تعذّر تحديث زوايا المادة." };
  }
  if (uniqueAngles.length > 0) {
    const { error: insAnglesErr } = await supabase
      .from("article_angles")
      .insert(
        uniqueAngles.map((angleId) => ({
          article_id: articleId,
          angle_id: angleId,
        }))
      );
    if (insAnglesErr) {
      return { ok: false, savedSources: [], error: "تعذّر حفظ زوايا المادة." };
    }
  }

  // 3. Tags (upsert missing tag rows then sync article_tags)
  const cleanTags = new Map<string, string>();
  for (const name of tagNames) {
    const trimmed = name.trim();
    if (!trimmed) continue;
    const slug = generateEditorialSlug(trimmed);
    if (!cleanTags.has(slug)) {
      cleanTags.set(slug, trimmed);
    }
  }

  const { error: delTagsErr } = await supabase
    .from("article_tags")
    .delete()
    .eq("article_id", articleId);
  if (delTagsErr) {
    return { ok: false, savedSources: [], error: "تعذّر تحديث وسوم المادة." };
  }

  if (cleanTags.size > 0) {
    const slugs = Array.from(cleanTags.keys());
    const { data: existingTags } = await supabase
      .from("tags")
      .select("id, slug")
      .in("slug", slugs);

    const tagIdBySlug = new Map(
      (existingTags ?? []).map((t) => [t.slug, t.id])
    );

    const missingTagRows = slugs
      .filter((slug) => !tagIdBySlug.has(slug))
      .map((slug) => ({
        slug,
        name: cleanTags.get(slug) ?? slug,
      }));

    if (missingTagRows.length > 0) {
      const { data: insertedTags } = await supabase
        .from("tags")
        .upsert(missingTagRows, { onConflict: "slug" })
        .select("id, slug");

      for (const t of insertedTags ?? []) {
        tagIdBySlug.set(t.slug, t.id);
      }
    }

    const linkIds = Array.from(new Set(tagIdBySlug.values()));
    if (linkIds.length > 0) {
      await supabase.from("article_tags").insert(
        linkIds.map((tagId) => ({
          article_id: articleId,
          tag_id: tagId,
        }))
      );
    }
  }

  // 4. Sources (preserve IDs so repeated autosaves don't create duplicates)
  const validSources = sources
    .filter((s) => s.title.trim().length > 0)
    .map((s, idx) => ({
      id: s.id,
      kind: s.kind,
      title: s.title.trim(),
      publisher: s.publisher.trim(),
      url: normalizeOptionalHttpUrl(s.url),
      published_date: s.published_date,
      note: s.note.trim(),
      sort_order: idx,
    }));

  const { data: existingSources } = await supabase
    .from("sources")
    .select("id")
    .eq("article_id", articleId);

  const keepIds = new Set(
    validSources
      .map((s) => s.id)
      .filter((id): id is string => typeof id === "string")
  );
  const removeIds = (existingSources ?? [])
    .map((s) => s.id)
    .filter((id) => !keepIds.has(id));

  if (removeIds.length > 0) {
    await supabase.from("sources").delete().in("id", removeIds);
  }

  for (const src of validSources) {
    if (src.id) {
      await supabase
        .from("sources")
        .update({
          kind: src.kind,
          title: src.title,
          publisher: src.publisher,
          url: src.url,
          published_date: src.published_date,
          note: src.note,
          sort_order: src.sort_order,
        })
        .eq("id", src.id)
        .eq("article_id", articleId);
    } else {
      await supabase.from("sources").insert({
        article_id: articleId,
        kind: src.kind,
        title: src.title,
        publisher: src.publisher,
        url: src.url,
        published_date: src.published_date,
        note: src.note,
        sort_order: src.sort_order,
      });
    }
  }

  const { data: syncedSources } = await supabase
    .from("sources")
    .select(
      "id, kind, title, publisher, url, published_date, note, sort_order"
    )
    .eq("article_id", articleId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  return {
    ok: true,
    savedSources: (syncedSources ?? []) as ArticleSourceInput[],
  };
}

export async function saveArticleDraftAction(
  rawInput: SaveArticleInput
): Promise<SaveArticleResult> {
  const profile = await getCurrentEditorialUser();
  if (!profile) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً.",
    };
  }

  const parsed = draftPayloadSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      error: parsed.error.issues[0]?.message ?? "تحقق من البيانات المدخلة.",
    };
  }

  const data = parsed.data;
  const plainText = extractPlainTextFromTipTap(data.content_json);
  const readingTimeMin = calculateReadingTimeMinutes(plainText);
  const autoSlugFromTitle = !data.slug;
  const initialSlug = generateEditorialSlug(data.slug || data.title);
  const cleanTypeData = sanitizeTypeData(data.type_data);
  const cleanSeoMeta = sanitizeSeoMeta(data.seo_meta);
  const supabase = await createClient();

  // CREATE FLOW (/studio/articles/new first save)
  if (!data.id) {
    if (!canCreateArticle(profile)) {
      return {
        ok: false,
        code: "FORBIDDEN",
        error: "لا تملك صلاحية إنشاء مواد جديدة.",
      };
    }

    let chosenSlug = initialSlug;
    let inserted: {
      id: string;
      version: number;
      slug: string;
      updated_at: string;
      reading_time_min: number;
    } | null = null;

    for (let attempt = 0; attempt < 2; attempt++) {
      const { data: created, error: insertError } = await supabase
        .from("articles")
        .insert({
          type: data.type,
          status: "draft",
          title: data.title,
          subtitle: data.subtitle,
          excerpt: data.excerpt,
          slug: chosenSlug,
          content_json: data.content_json as Json,
          content_text: plainText,
          cover_media_id: data.cover_media_id,
          reading_time_min: readingTimeMin,
          seo_meta: cleanSeoMeta as Json,
          type_data: cleanTypeData as Json,
          created_by: profile.id,
        })
        .select("id, version, slug, updated_at, reading_time_min")
        .single();

      if (!insertError && created) {
        inserted = created;
        break;
      }

      if (insertError?.code === "23505" && autoSlugFromTitle && attempt === 0) {
        chosenSlug = `${initialSlug}-${crypto.randomUUID().slice(0, 6)}`;
        continue;
      }

      if (insertError?.code === "23505") {
        return {
          ok: false,
          code: "SLUG_CONFLICT",
          error: "هذا الرابط (Slug) مستخدم لمادة أخرى. اختر رابطاً مختلفاً.",
        };
      }

      return {
        ok: false,
        code: "ERROR",
        error: "تعذّر حفظ المسودة الجديدة. تحقق من الاتصال وحاول مجدداً.",
      };
    }

    if (!inserted) {
      return {
        ok: false,
        code: "ERROR",
        error: "تعذّر حفظ المسودة الجديدة.",
      };
    }

    await supabase.from("article_authors").upsert(
      {
        article_id: inserted.id,
        user_id: profile.id,
        author_role: "primary",
        sort_order: 0,
      },
      { onConflict: "article_id,user_id" }
    );

    const relSync = await syncArticleRelations(
      supabase,
      inserted.id,
      data.axisIds,
      data.angleIds,
      data.tags,
      data.sources
    );

    await supabase.from("activity_log").insert({
      actor_id: profile.id,
      entity_type: "article",
      entity_id: inserted.id,
      action: "created",
      to_status: "draft",
    });

    revalidatePath("/studio");
    revalidatePath("/studio/articles");

    return {
      ok: true,
      articleId: inserted.id,
      version: inserted.version,
      slug: inserted.slug,
      updatedAt: inserted.updated_at,
      readingTimeMin: inserted.reading_time_min,
      savedSources: relSync.savedSources,
    };
  }

  // UPDATE FLOW with Optimistic Locking
  if (!data.expectedVersion) {
    return {
      ok: false,
      code: "VALIDATION",
      error: "رقم نسخة المسودة مطلوب للتحقق من التعديل المتزامن.",
    };
  }

  const [{ data: existingArticle }, { data: authorLink }] = await Promise.all([
    supabase
      .from("articles")
      .select("id, status, slug, created_by, version")
      .eq("id", data.id)
      .maybeSingle(),
    supabase
      .from("article_authors")
      .select("user_id")
      .eq("article_id", data.id)
      .eq("user_id", profile.id)
      .maybeSingle(),
  ]);

  if (!existingArticle) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "لم يُعثر على المادة المطلوبة.",
    };
  }

  const isCoAuthor = Boolean(authorLink);
  if (
    !canEditArticle(
      profile,
      existingArticle.created_by,
      existingArticle.status,
      isCoAuthor
    )
  ) {
    return {
      ok: false,
      code: "FORBIDDEN",
      error: "لا تملك صلاحية تعديل هذه المادة في حالتها الحالية.",
    };
  }

  if (existingArticle.version !== data.expectedVersion) {
    return {
      ok: false,
      code: "CONFLICT",
      currentVersion: existingArticle.version,
      error:
        "تم تحديث هذه المسودة من قِبل محرر آخر أثناء تعديلك. أعد تحميل أحدث نسخة قبل المتابعة حتى لا تُفقد التغييرات.",
    };
  }

  const { data: updated, error: updateError } = await supabase
    .from("articles")
    .update({
      type: data.type,
      title: data.title,
      subtitle: data.subtitle,
      excerpt: data.excerpt,
      slug: initialSlug,
      content_json: data.content_json as Json,
      content_text: plainText,
      cover_media_id: data.cover_media_id,
      reading_time_min: readingTimeMin,
      seo_meta: cleanSeoMeta as Json,
      type_data: cleanTypeData as Json,
      version: data.expectedVersion + 1,
    })
    .eq("id", data.id)
    .eq("version", data.expectedVersion)
    .select("id, version, slug, updated_at, reading_time_min")
    .maybeSingle();

  if (updateError) {
    if (updateError.code === "23505") {
      return {
        ok: false,
        code: "SLUG_CONFLICT",
        error: "هذا الرابط (Slug) مستخدم لمادة أخرى. اختر رابطاً مختلفاً.",
      };
    }

    if (updateError.code === "40001") {
      const { data: latest } = await supabase
        .from("articles")
        .select("version")
        .eq("id", data.id)
        .maybeSingle();
      return {
        ok: false,
        code: "CONFLICT",
        currentVersion: latest?.version,
        error:
          "تم تحديث هذه المسودة من قِبل محرر آخر أثناء تعديلك. أعد تحميل أحدث نسخة قبل المتابعة.",
      };
    }

    return {
      ok: false,
      code: "ERROR",
      error: "تعذّر حفظ التعديلات. تحقق من الاتصال وحاول مرة أخرى.",
    };
  }

  if (!updated) {
    const { data: latest } = await supabase
      .from("articles")
      .select("version")
      .eq("id", data.id)
      .maybeSingle();

    return {
      ok: false,
      code: "CONFLICT",
      currentVersion: latest?.version,
      error:
        "تم تحديث هذه المسودة من قِبل محرر آخر أثناء تعديلك. أعد تحميل أحدث نسخة قبل المتابعة.",
    };
  }

  const relSync = await syncArticleRelations(
    supabase,
    updated.id,
    data.axisIds,
    data.angleIds,
    data.tags,
    data.sources
  );

  // Preserve permanent URL continuity & revalidate public caches when editing published articles
  if (existingArticle.status === "published") {
    if (existingArticle.slug !== updated.slug) {
      await supabase.from("article_slug_redirects").upsert(
        {
          old_slug: existingArticle.slug,
          article_id: updated.id,
        },
        { onConflict: "old_slug" }
      );
    }

    revalidateEditorialContent({
      slug: updated.slug,
      oldSlug: existingArticle.slug,
      affectsFrontpage: true,
      affectsArticlesList: true,
    });
  }

  revalidatePath("/studio");
  revalidatePath("/studio/articles");
  revalidatePath(`/studio/articles/${updated.id}`);

  return {
    ok: true,
    articleId: updated.id,
    version: updated.version,
    slug: updated.slug,
    updatedAt: updated.updated_at,
    readingTimeMin: updated.reading_time_min,
    savedSources: relSync.savedSources,
  };
}
