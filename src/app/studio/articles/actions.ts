"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  canArchiveOrUnpublish,
  canCreateArticle,
  canDeleteArticle,
  canEditArticle,
} from "@/lib/auth/rbac";
import { getCurrentEditorialUser } from "@/lib/auth/session";
import { revalidateEditorialContent } from "@/lib/cache/tags";
import {
  calculateReadingTimeMinutes,
  extractPlainTextFromTipTap,
  generateEditorialSlug,
} from "@/lib/editorial/helpers";
import { evaluateImageAltChecklist } from "@/lib/editorial/publish-gate";
import type {
  ArticleSourceInput,
  AuthorAssignment,
} from "@/lib/editorial/types";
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

const authorAssignmentSchema = z.object({
  user_id: z.uuid(),
  author_role: z.enum(["primary", "co_author", "fact_checker"]).default("co_author"),
  sort_order: z.number().int().min(0).default(0),
});

const draftPayloadSchema = z.object({
  id: z.uuid().optional(),
  expectedVersion: z.number().int().min(1).optional(),
  type: articleTypeSchema.default("article"),
  kicker: z.string().trim().max(120).default(""),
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
  authors: z.array(authorAssignmentSchema).optional(),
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

function sanitizeTypeData(
  raw: Record<string, unknown>
): Record<string, string | boolean | string[]> {
  const clean: Record<string, string | boolean | string[]> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string" && v.trim().length > 0) {
      clean[k] = v.trim();
    } else if (typeof v === "boolean") {
      clean[k] = v;
    } else if (Array.isArray(v)) {
      const cleanArr = v
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
      if (cleanArr.length > 0) {
        clean[k] = cleanArr;
      }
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
  angleIds: string[],
  tagNames: string[],
  sources: z.infer<typeof sourceInputSchema>[],
  authors?: AuthorAssignment[]
): Promise<{ ok: boolean; savedSources: ArticleSourceInput[]; error?: string }> {
  // 1. Optional Team Contributors (article_authors)
  if (authors && authors.length > 0) {
    const seenUsers = new Set<string>();
    const dedupedAuthors: Array<{
      article_id: string;
      user_id: string;
      author_role: "primary" | "co_author" | "fact_checker";
      sort_order: number;
    }> = [];
    for (const a of authors) {
      if (seenUsers.has(a.user_id)) continue;
      seenUsers.add(a.user_id);
      dedupedAuthors.push({
        article_id: articleId,
        user_id: a.user_id,
        author_role: a.author_role,
        sort_order: dedupedAuthors.length,
      });
    }

    const { error: delAuthErr } = await supabase
      .from("article_authors")
      .delete()
      .eq("article_id", articleId);
    if (!delAuthErr && dedupedAuthors.length > 0) {
      await supabase.from("article_authors").insert(dedupedAuthors);
    }
  }

  // 2. Optional Angles (topics)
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
          kicker: data.kicker,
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

    const authorsToSync: AuthorAssignment[] =
      data.authors && data.authors.length > 0
        ? data.authors.map((a, idx) => ({
            user_id: a.user_id,
            author_role: a.author_role,
            sort_order: idx,
          }))
        : [
            {
              user_id: profile.id,
              author_role: "primary",
              sort_order: 0,
            },
          ];

    const relSync = await syncArticleRelations(
      supabase,
      inserted.id,
      data.angleIds,
      data.tags,
      data.sources,
      authorsToSync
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

  if (existingArticle.status === "published" || existingArticle.status === "scheduled") {
    const cover = data.cover_media_id
      ? await supabase.from("media").select("alt_text").eq("id", data.cover_media_id).maybeSingle()
      : null;
    if (cover?.error) {
      return { ok: false, code: "ERROR", error: "تعذّر التحقق من بيانات صورة الغلاف. حاول مجدداً." };
    }

    const failedCheck = evaluateImageAltChecklist({
      contentJson: data.content_json,
      coverMediaId: data.cover_media_id,
      coverAltText: cover?.data?.alt_text,
    }).find((item) => !item.passed);

    if (failedCheck) {
      return {
        ok: false,
        code: "VALIDATION",
        error: failedCheck.hint ?? failedCheck.label,
      };
    }
  }

  const { data: updated, error: updateError } = await supabase
    .from("articles")
    .update({
      type: data.type,
      kicker: data.kicker,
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
    data.angleIds,
    data.tags,
    data.sources,
    data.authors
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

export async function deleteArticleAction(rawArticleId: string): Promise<{
  ok: boolean;
  error?: string;
}> {
  const profile = await getCurrentEditorialUser();
  if (!profile) {
    return { ok: false, error: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً." };
  }

  const parsedId = z.uuid().safeParse(rawArticleId);
  if (!parsedId.success) {
    return { ok: false, error: "معرّف المادة غير صالح." };
  }

  const supabase = await createClient();
  const { data: article } = await supabase
    .from("articles")
    .select("id, slug, status, created_by, title")
    .eq("id", parsedId.data)
    .maybeSingle();

  if (!article) {
    return { ok: false, error: "لم يُعثر على المادة المطلوبة." };
  }

  if (!canDeleteArticle(profile, article.created_by, article.status)) {
    return {
      ok: false,
      error:
        "لا تملك صلاحية حذف هذه المادة (يُسمح للكاتب بحذف أفكاره ومسوداته الخاصة فقط).",
    };
  }

  const { error } = await supabase
    .from("articles")
    .delete()
    .eq("id", article.id);

  if (error) {
    return { ok: false, error: "تعذّر حذف المادة. تأكد من الصلاحيات." };
  }

  await supabase.from("activity_log").insert({
    actor_id: profile.id,
    entity_type: "article",
    entity_id: article.id,
    action: "deleted",
    from_status: article.status,
    metadata: { title: article.title },
  });

  revalidateEditorialContent({
    slug: article.slug,
    affectsFrontpage: article.status === "published",
    affectsArticlesList: true,
  });
  revalidatePath("/studio");
  revalidatePath("/studio/articles");
  return { ok: true };
}

const bulkActionSchema = z.object({
  articleIds: z.array(z.uuid()).min(1, "حدد مادة واحدة على الأقل."),
  operation: z.enum(["archive", "delete"]),
});

export async function bulkArticlesAction(
  rawInput: z.input<typeof bulkActionSchema>
): Promise<{
  ok: boolean;
  processedCount?: number;
  error?: string;
}> {
  const profile = await getCurrentEditorialUser();
  if (!profile) {
    return { ok: false, error: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً." };
  }

  const parsed = bulkActionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "تحقق من المواد المحددة.",
    };
  }

  const uniqueIds = Array.from(new Set(parsed.data.articleIds));
  const supabase = await createClient();

  const { data: targets, error: fetchErr } = await supabase
    .from("articles")
    .select("id, slug, status, created_by, title")
    .in("id", uniqueIds);

  if (fetchErr || !targets || targets.length === 0) {
    return { ok: false, error: "تعذّر قراءة المواد المحددة." };
  }

  if (parsed.data.operation === "archive") {
    if (!canArchiveOrUnpublish(profile)) {
      return {
        ok: false,
        error: "الأرشفة الجماعية متاحة لمدير النظام ورئيس التحرير فقط.",
      };
    }

    const { error: updErr } = await supabase
      .from("articles")
      .update({ status: "archived", scheduled_at: null })
      .in(
        "id",
        targets.map((t) => t.id)
      );

    if (updErr) {
      return { ok: false, error: "تعذّر أرشفة المواد المحددة." };
    }

    await supabase.from("activity_log").insert(
      targets.map((t) => ({
        actor_id: profile.id,
        entity_type: "article",
        entity_id: t.id,
        action: "archived",
        from_status: t.status,
        to_status: "archived",
        metadata: { bulk: true },
      }))
    );

    revalidateEditorialContent({ affectsFrontpage: true, affectsArticlesList: true });
    revalidatePath("/studio");
    revalidatePath("/studio/articles");
    return { ok: true, processedCount: targets.length };
  }

  // Delete operation — verify permission per target strictly
  const unauthorized = targets.find(
    (t) => !canDeleteArticle(profile, t.created_by, t.status)
  );
  if (unauthorized) {
    return {
      ok: false,
      error: `لا تملك صلاحية حذف «${unauthorized.title}» في حالتها الحالية.`,
    };
  }

  const { error: delErr } = await supabase
    .from("articles")
    .delete()
    .in(
      "id",
      targets.map((t) => t.id)
    );

  if (delErr) {
    return { ok: false, error: "تعذّر حذف المواد المحددة." };
  }

  await supabase.from("activity_log").insert(
    targets.map((t) => ({
      actor_id: profile.id,
      entity_type: "article",
      entity_id: t.id,
      action: "deleted",
      from_status: t.status,
      metadata: { bulk: true, title: t.title },
    }))
  );

  revalidateEditorialContent({ affectsFrontpage: true, affectsArticlesList: true });
  revalidatePath("/studio");
  revalidatePath("/studio/articles");
  return { ok: true, processedCount: targets.length };
}
