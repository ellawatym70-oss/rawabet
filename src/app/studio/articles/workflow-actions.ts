"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  canArchiveOrUnpublish,
  canEditArticle,
  canRecordPublicCorrection,
  canReviewFacts,
  canTransitionArticle,
  type ArticleStatus,
} from "@/lib/auth/rbac";
import { getCurrentEditorialUser } from "@/lib/auth/session";
import { verifyReviewAuthorization } from "@/lib/auth/review-authorization";
import { revalidateEditorialContent } from "@/lib/cache/tags";
import {
  calculateReadingTimeMinutes,
  extractPlainTextFromTipTap,
} from "@/lib/editorial/helpers";
import {
  evaluateInlineImageAlt,
  evaluatePublishChecklist,
  type GateTypeDataLike,
  type PublishChecklistResult,
} from "@/lib/editorial/publish-gate";
import type { ArticleRevisionItem, ReviewNoteItem } from "@/lib/editorial/types";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

const articleStatusSchema = z.enum([
  "pitch",
  "draft",
  "in_review",
  "changes_requested",
  "ready",
  "scheduled",
  "published",
  "archived",
]);

const transitionSchema = z.object({
  articleId: z.uuid("معرّف المادة غير صالح."),
  expectedVersion: z.number().int().min(1),
  nextStatus: articleStatusSchema,
  reviewNote: z.string().trim().max(2000).optional(),
  scheduledAt: z.string().trim().optional(),
  reviewPin: z.string().max(8).optional(),
});

export interface WorkflowActionResult {
  ok: boolean;
  code?:
    | "UNAUTHENTICATED"
    | "FORBIDDEN"
    | "VALIDATION"
    | "NOT_FOUND"
    | "CONFLICT"
    | "QUALITY_GATE"
    | "REVIEW_PIN"
    | "ERROR";
  error?: string;
  currentVersion?: number;
  status?: ArticleStatus;
  version?: number;
  publishedAt?: string | null;
  scheduledAt?: string | null;
  gate?: PublishChecklistResult;
  revision?: ArticleRevisionItem;
  note?: ReviewNoteItem;
  restored?: {
    title: string;
    subtitle: string;
    excerpt: string;
    content_json: Record<string, unknown>;
    readingTimeMin: number;
  };
}

function buildSnapshotPayload(
  article: {
    type: string;
    title: string;
    subtitle: string;
    excerpt: string;
    slug: string;
    content_json: unknown;
    cover_media_id: string | null;
    type_data: unknown;
    seo_meta: unknown;
  },
  axisIds: string[],
  angleIds: string[]
): Record<string, unknown> {
  return {
    type: article.type,
    title: article.title,
    subtitle: article.subtitle,
    excerpt: article.excerpt,
    slug: article.slug,
    content_json: article.content_json,
    cover_media_id: article.cover_media_id,
    type_data: article.type_data,
    seo_meta: article.seo_meta,
    axisIds,
    angleIds,
  };
}

export async function transitionArticleStatusAction(
  rawInput: z.input<typeof transitionSchema>
): Promise<WorkflowActionResult> {
  const profile = await getCurrentEditorialUser();
  if (!profile) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً.",
    };
  }

  const parsed = transitionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      error: parsed.error.issues[0]?.message ?? "بيانات الانتقال غير صالحة.",
    };
  }

  const { articleId, expectedVersion, nextStatus, scheduledAt } =
    parsed.data;

  const supabase = await createClient();

  const [
    { data: existing },
    { data: authors },
    { data: axisLinks },
    { data: angleLinks },
    { data: sources },
  ] = await Promise.all([
    supabase
      .from("articles")
      .select(
        "id, type, status, title, subtitle, excerpt, slug, content_json, content_text, cover_media_id, reading_time_min, type_data, seo_meta, version, published_at, scheduled_at, facts_reviewed, created_by"
      )
      .eq("id", articleId)
      .maybeSingle(),
    supabase
      .from("article_authors")
      .select("user_id")
      .eq("article_id", articleId),
    supabase
      .from("article_axes")
      .select("axis_id, axes(slug)")
      .eq("article_id", articleId),
    supabase
      .from("article_angles")
      .select("angle_id")
      .eq("article_id", articleId),
    supabase
      .from("sources")
      .select("title, url")
      .eq("article_id", articleId),
  ]);

  if (!existing) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "لم يُعثر على المادة المطلوبة.",
    };
  }

  if (existing.version !== expectedVersion) {
    return {
      ok: false,
      code: "CONFLICT",
      currentVersion: existing.version,
      error:
        "تم تحديث المسودة من محرر آخر. أعد تحميل أحدث نسخة قبل تغيير الحالة.",
    };
  }

  const isOwnerOrCoAuthor =
    existing.created_by === profile.id ||
    (authors ?? []).some((a) => a.user_id === profile.id);

  if (
    !canTransitionArticle(profile, existing.status, nextStatus, isOwnerOrCoAuthor)
  ) {
    return {
      ok: false,
      code: "FORBIDDEN",
      error: "لا تملك صلاحية تنفيذ هذا الانتقال التحريري في حالة المادة الحالية.",
    };
  }

  if (nextStatus === "changes_requested") {
    return {
      ok: false,
      code: "FORBIDDEN",
      error: "افتح المادة في قسم «قيد المراجعة» لإرجاعها مع تعليق.",
    };
  }

  if (
    (nextStatus === "archived" ||
      (existing.status === "published" && nextStatus !== "published")) &&
    !canArchiveOrUnpublish(profile)
  ) {
    return {
      ok: false,
      code: "FORBIDDEN",
      error: "الأرشفة أو سحب النشر صلاحية محصورة بمدير النظام ورئيس التحرير.",
    };
  }

  let resolvedScheduledAt: string | null = null;
  if (nextStatus === "scheduled") {
    const parsedTime = scheduledAt ? Date.parse(scheduledAt) : Number.NaN;
    if (!Number.isFinite(parsedTime) || parsedTime <= Date.now()) {
      return {
        ok: false,
        code: "VALIDATION",
        error: "اختر تاريخاً ووقتاً مستقبلياً صالحاً لجدولة النشر.",
      };
    }
    resolvedScheduledAt = new Date(parsedTime).toISOString();
  }

  const axisIds = (axisLinks ?? []).map((a) => a.axis_id);
  const angleIds = (angleLinks ?? []).map((a) => a.angle_id);
  const axisSlugs = (axisLinks ?? [])
    .map((a) => (a.axes as { slug?: string } | null)?.slug)
    .filter((s): s is string => typeof s === "string");

  // Enforce mandatory Pre-Publish Quality Gate before publishing or scheduling
  if (nextStatus === "published" || nextStatus === "scheduled") {
    let coverAltText: string | null = null;
    if (existing.cover_media_id) {
      const { data: coverRow, error: coverError } = await supabase
        .from("media")
        .select("alt_text")
        .eq("id", existing.cover_media_id)
        .maybeSingle();
      if (coverError) {
        return { ok: false, code: "ERROR", error: "تعذّر التحقق من بيانات صورة الغلاف. حاول مجدداً." };
      }
      coverAltText = coverRow?.alt_text ?? null;
    }

    const gate = evaluatePublishChecklist({
      title: existing.title,
      excerpt: existing.excerpt,
      type: existing.type,
      contentText: existing.content_text,
      contentJson: existing.content_json,
      coverMediaId: existing.cover_media_id,
      coverAltText,
      typeData:
        existing.type_data &&
        typeof existing.type_data === "object" &&
        !Array.isArray(existing.type_data)
          ? (existing.type_data as GateTypeDataLike)
          : {},
      sources: (sources ?? []).map((s) => ({ title: s.title, url: s.url })),
      factsReviewed: existing.facts_reviewed,
      hasAuthor: (authors?.length ?? 0) > 0 || Boolean(existing.created_by),
    });

    if (!gate.canPublish) {
      const firstFail = gate.items.find((i) => i.required && !i.passed);
      return {
        ok: false,
        code: "QUALITY_GATE",
        gate,
        error:
          firstFail?.hint ??
          "توجد بنود إلزامية غير مكتملة في قائمة التحقق قبل النشر.",
      };
    }
  }

  const shouldRecordSnapshot =
    nextStatus === "in_review" ||
    nextStatus === "published" ||
    nextStatus === "archived";

  const snapshotPayload = buildSnapshotPayload(existing, axisIds, angleIds);
  const changeSummaryByStatus: Record<string, string> = {
    in_review: "إرسال النسخة للمراجعة التحريرية",
    published: "اعتماد ونشر المادة",
    archived: "أرشفة المادة",
  };

  // Writers lose edit permission on article_revisions once status flips to 'in_review',
  // so insert the pre-transition snapshot BEFORE updating status to 'in_review'.
  let insertedRevision: ArticleRevisionItem | undefined;
  if (shouldRecordSnapshot && profile.role === "writer") {
    const { data: revRow } = await supabase
      .from("article_revisions")
      .insert({
        article_id: existing.id,
        editor_id: profile.id,
        version: expectedVersion + 1,
        snapshot_json: snapshotPayload as Json,
        change_summary: changeSummaryByStatus[nextStatus] ?? "",
        is_public_correction: false,
      })
      .select(
        "id, editor_id, version, snapshot_json, change_summary, is_public_correction, created_at"
      )
      .maybeSingle();

    if (revRow) {
      insertedRevision = {
        id: revRow.id,
        editor_id: revRow.editor_id,
        editor_name: profile.full_name,
        version: revRow.version,
        snapshot_json: snapshotPayload,
        change_summary: revRow.change_summary,
        is_public_correction: revRow.is_public_correction,
        created_at: revRow.created_at,
      };
    }
  }

  let originalEditionSlug: string | null = null;
  const { data: updated, error: updateErr } = await (async () => {
    if (nextStatus === "published" || nextStatus === "scheduled") {
      const authorization = await verifyReviewAuthorization(profile, parsed.data.reviewPin);
      if (!authorization.ok) {
        return { data: null, error: { code: "REVIEW_PIN", message: authorization.error } };
      }
      const approved = await authorization.admin.rpc("approve_article_publication", {
        actor_id: profile.id,
        verified_digest: authorization.digest,
        article_id: existing.id,
        expected_version: expectedVersion,
        target_status: nextStatus,
        publish_at: resolvedScheduledAt,
      }).maybeSingle();
      if (approved.data && nextStatus === "published" && existing.slug.startsWith("revision-")) {
        originalEditionSlug = (await authorization.admin.rpc("get_original_article_for_copy", { copy_id: existing.id })).data;
      }
      return approved;
    }
    return supabase.from("articles")
      .update({ status: nextStatus, scheduled_at: null, version: expectedVersion + 1 })
      .eq("id", existing.id)
      .eq("version", expectedVersion)
      .select("id, status, version, published_at, scheduled_at")
      .maybeSingle();
  })();

  if (updateErr || !updated) {
    if (updateErr) {
      return {
        ok: false,
        code: updateErr.code === "REVIEW_PIN" ? "REVIEW_PIN" : updateErr.code === "40001" ? "CONFLICT" : "ERROR",
        error: updateErr.code === "REVIEW_PIN" ? updateErr.message : "تعذّر تحديث حالة المادة.",
      };
    }
    return {
      ok: false,
      code: "CONFLICT",
      error: "تعارض في نسخة المسودة أثناء تغيير الحالة. أعد تحميل الصفحة.",
    };
  }

  if (shouldRecordSnapshot && profile.role !== "writer") {
    const { data: revRow } = await supabase
      .from("article_revisions")
      .insert({
        article_id: existing.id,
        editor_id: profile.id,
        version: updated.version,
        snapshot_json: snapshotPayload as Json,
        change_summary: changeSummaryByStatus[nextStatus] ?? "",
        is_public_correction: false,
      })
      .select(
        "id, editor_id, version, snapshot_json, change_summary, is_public_correction, created_at"
      )
      .maybeSingle();

    if (revRow) {
      insertedRevision = {
        id: revRow.id,
        editor_id: revRow.editor_id,
        editor_name: profile.full_name,
        version: revRow.version,
        snapshot_json: snapshotPayload,
        change_summary: revRow.change_summary,
        is_public_correction: revRow.is_public_correction,
        created_at: revRow.created_at,
      };
    }
  }

  const logAction =
    nextStatus === "published"
      ? "published"
      : nextStatus === "archived"
        ? "archived"
        : "status_changed";

  await supabase.from("activity_log").insert({
    actor_id: profile.id,
    entity_type: "article",
    entity_id: existing.id,
    action: logAction,
    from_status: existing.status,
    to_status: nextStatus,
  });

  if (existing.status === "published" || nextStatus === "published") {
    revalidateEditorialContent({
      slug: originalEditionSlug ?? existing.slug,
      axisSlugs,
      affectsFrontpage: true,
      affectsArticlesList: true,
    });
  }

  revalidatePath("/studio");
  revalidatePath("/studio/articles");
  revalidatePath(`/studio/articles/${existing.id}`);

  return {
    ok: true,
    status: updated.status,
    version: updated.version,
    publishedAt: updated.published_at,
    scheduledAt: updated.scheduled_at,
    revision: insertedRevision,
  };
}

const correctionSchema = z.object({
  articleId: z.uuid(),
  changeSummary: z
    .string()
    .trim()
    .min(5, "اكتب ملخص التعديل أو التصحيح (5 أحرف على الأقل).")
    .max(500),
  isPublicCorrection: z.boolean().default(true),
});

export async function publishArticleCorrectionAction(
  rawInput: z.input<typeof correctionSchema>
): Promise<WorkflowActionResult> {
  const profile = await getCurrentEditorialUser();
  if (!profile) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً.",
    };
  }

  const parsed = correctionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      error: parsed.error.issues[0]?.message ?? "تحقق من ملخص التعديل.",
    };
  }

  const { articleId, changeSummary, isPublicCorrection } = parsed.data;
  const supabase = await createClient();

  const [{ data: existing }, { data: axisLinks }, { data: angleLinks }] =
    await Promise.all([
      supabase
        .from("articles")
        .select(
          "id, type, status, title, subtitle, excerpt, slug, content_json, cover_media_id, type_data, seo_meta, version, created_by"
        )
        .eq("id", articleId)
        .maybeSingle(),
      supabase
        .from("article_axes")
        .select("axis_id, axes(slug)")
        .eq("article_id", articleId),
      supabase
        .from("article_angles")
        .select("angle_id")
        .eq("article_id", articleId),
    ]);

  if (!existing) {
    return { ok: false, code: "NOT_FOUND", error: "المادة غير موجودة." };
  }

  if (existing.status !== "published") {
    return {
      ok: false,
      code: "VALIDATION",
      error: "سجل التصحيحات العلني متاح للمواد المنشورة فقط.",
    };
  }

  if (!canEditArticle(profile, existing.created_by, existing.status)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      error: "لا تملك صلاحية تعديل هذه المادة المنشورة.",
    };
  }

  if (isPublicCorrection && !canRecordPublicCorrection(profile)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      error: "تسجيل التصحيح العلني محصور بمدير النظام ورئيس التحرير.",
    };
  }

  const axisIds = (axisLinks ?? []).map((a) => a.axis_id);
  const angleIds = (angleLinks ?? []).map((a) => a.angle_id);
  const axisSlugs = (axisLinks ?? [])
    .map((a) => (a.axes as { slug?: string } | null)?.slug)
    .filter((s): s is string => typeof s === "string");

  const snapshotPayload = buildSnapshotPayload(existing, axisIds, angleIds);

  const { data: revRow, error: revErr } = await supabase
    .from("article_revisions")
    .insert({
      article_id: existing.id,
      editor_id: profile.id,
      version: existing.version,
      snapshot_json: snapshotPayload as Json,
      change_summary: changeSummary,
      is_public_correction: isPublicCorrection,
    })
    .select(
      "id, editor_id, version, snapshot_json, change_summary, is_public_correction, created_at"
    )
    .single();

  if (revErr || !revRow) {
    return {
      ok: false,
      code: "ERROR",
      error: "تعذّر حفظ سجل التعديل أو التصحيح.",
    };
  }

  await supabase.from("activity_log").insert({
    actor_id: profile.id,
    entity_type: "article",
    entity_id: existing.id,
    action: "updated",
    from_status: "published",
    to_status: "published",
    metadata: {
      is_public_correction: isPublicCorrection,
      change_summary: changeSummary,
    },
  });

  revalidateEditorialContent({
    slug: existing.slug,
    axisSlugs,
    affectsFrontpage: true,
    affectsArticlesList: true,
  });

  revalidatePath(`/studio/articles/${existing.id}`);

  return {
    ok: true,
    revision: {
      id: revRow.id,
      editor_id: revRow.editor_id,
      editor_name: profile.full_name,
      version: revRow.version,
      snapshot_json: snapshotPayload,
      change_summary: revRow.change_summary,
      is_public_correction: revRow.is_public_correction,
      created_at: revRow.created_at,
    },
  };
}

export async function toggleFactsReviewedAction(input: {
  articleId: string;
  expectedVersion: number;
  reviewed: boolean;
}): Promise<WorkflowActionResult> {
  const profile = await getCurrentEditorialUser();
  if (!profile) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً.",
    };
  }

  if (!canReviewFacts(profile)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      error: "اعتماد تدقيق الحقائق واللغة متاح للمدققين والمحررين فقط.",
    };
  }

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("articles")
    .update({
      facts_reviewed: input.reviewed,
      facts_reviewed_by: input.reviewed ? profile.id : null,
      facts_reviewed_at: input.reviewed ? new Date().toISOString() : null,
      version: input.expectedVersion + 1,
    })
    .eq("id", input.articleId)
    .eq("version", input.expectedVersion)
    .select("id, version")
    .maybeSingle();

  if (error || !updated) {
    return {
      ok: false,
      code: error ? "ERROR" : "CONFLICT",
      error: error
        ? error.message || "تعذّر تحديث حالة تدقيق الحقائق."
        : "تعارض في النسخة. أعد تحميل الصفحة.",
    };
  }

  await supabase.from("activity_log").insert({
    actor_id: profile.id,
    entity_type: "article",
    entity_id: input.articleId,
    action: "updated",
    metadata: { facts_reviewed: input.reviewed },
  });

  revalidatePath(`/studio/articles/${input.articleId}`);
  return { ok: true, version: updated.version };
}

export async function addReviewNoteAction(input: {
  articleId: string;
  body: string;
  blockId?: string | null;
}): Promise<WorkflowActionResult> {
  const profile = await getCurrentEditorialUser();
  if (!profile) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "انتهت الجلسة.",
    };
  }

  const trimmed = input.body.trim();
  if (trimmed.length < 2) {
    return {
      ok: false,
      code: "VALIDATION",
      error: "اكتب نص الملاحظة قبل الإرسال.",
    };
  }

  const supabase = await createClient();
  const { data: noteRow, error } = await supabase
    .from("review_notes")
    .insert({
      article_id: input.articleId,
      author_id: profile.id,
      block_id: input.blockId ?? null,
      body: trimmed,
      status: "open",
    })
    .select(
      "id, author_id, block_id, body, status, resolved_by, resolved_at, created_at"
    )
    .single();

  if (error || !noteRow) {
    return {
      ok: false,
      code: "FORBIDDEN",
      error: "لا تملك صلاحية إضافة ملاحظة مراجعة على هذه المادة.",
    };
  }

  revalidatePath(`/studio/articles/${input.articleId}`);
  return {
    ok: true,
    note: {
      ...noteRow,
      author_name: profile.full_name,
    },
  };
}

export async function updateReviewNoteStatusAction(input: {
  articleId: string;
  noteId: string;
  nextStatus: "resolved" | "dismissed";
}): Promise<WorkflowActionResult> {
  const profile = await getCurrentEditorialUser();
  if (!profile) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "انتهت الجلسة.",
    };
  }

  const supabase = await createClient();
  const { data: note, error } = await supabase
    .from("review_notes")
    .update({
      status: input.nextStatus,
      resolved_by: profile.id,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", input.noteId)
    .eq("article_id", input.articleId)
    .select(
      "id, author_id, block_id, body, status, resolved_by, resolved_at, created_at"
    )
    .maybeSingle();

  if (error || !note) {
    return {
      ok: false,
      code: "FORBIDDEN",
      error: "تعذّر تحديث حالة الملاحظة.",
    };
  }

  revalidatePath(`/studio/articles/${input.articleId}`);
  return {
    ok: true,
    note: {
      ...note,
      author_name: profile.full_name,
    },
  };
}

export async function restoreArticleRevisionAction(input: {
  articleId: string;
  revisionId: string;
  expectedVersion: number;
}): Promise<WorkflowActionResult> {
  const profile = await getCurrentEditorialUser();
  if (!profile) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "انتهت الجلسة.",
    };
  }

  const supabase = await createClient();
  const [{ data: existing }, { data: rev }] = await Promise.all([
    supabase
      .from("articles")
      .select("id, status, created_by, version, slug")
      .eq("id", input.articleId)
      .maybeSingle(),
    supabase
      .from("article_revisions")
      .select("id, snapshot_json, version")
      .eq("id", input.revisionId)
      .eq("article_id", input.articleId)
      .maybeSingle(),
  ]);

  if (!existing || !rev) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "لم يُعثر على المادة أو النسخة المطلوب استرجاعها.",
    };
  }

  if (!canEditArticle(profile, existing.created_by, existing.status)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      error: "لا تملك صلاحية استرجاع نسخة لهذه المادة.",
    };
  }

  if (existing.version !== input.expectedVersion) {
    return {
      ok: false,
      code: "CONFLICT",
      currentVersion: existing.version,
      error: "تعارض في النسخة الحالية. أعد تحميل الصفحة قبل الاسترجاع.",
    };
  }

  const snap =
    rev.snapshot_json &&
    typeof rev.snapshot_json === "object" &&
    !Array.isArray(rev.snapshot_json)
      ? (rev.snapshot_json as Record<string, unknown>)
      : {};

  const title = typeof snap.title === "string" && snap.title.trim() ? snap.title.trim() : "مسودة مسترجعة";
  const subtitle = typeof snap.subtitle === "string" ? snap.subtitle : "";
  const excerpt = typeof snap.excerpt === "string" ? snap.excerpt : "";
  const contentJson =
    snap.content_json && typeof snap.content_json === "object"
      ? (snap.content_json as Json)
      : ({ type: "doc", content: [{ type: "paragraph" }] } as Json);

  if (existing.status === "published" || existing.status === "scheduled") {
    const altCheck = evaluateInlineImageAlt(contentJson);
    if (!altCheck.passed) {
      return {
        ok: false,
        code: "QUALITY_GATE",
        error: "النسخة التاريخية فيها صور داخل المتن من غير وصف بديل.",
      };
    }
  }

  const plainText = extractPlainTextFromTipTap(contentJson);
  const readingTimeMin = calculateReadingTimeMinutes(plainText);

  const { data: updated, error: updErr } = await supabase
    .from("articles")
    .update({
      title,
      subtitle,
      excerpt,
      content_json: contentJson,
      content_text: plainText,
      reading_time_min: readingTimeMin,
      version: input.expectedVersion + 1,
    })
    .eq("id", input.articleId)
    .eq("version", input.expectedVersion)
    .select("id, version")
    .maybeSingle();

  if (updErr || !updated) {
    return {
      ok: false,
      code: "ERROR",
      error: "تعذّر استرجاع النسخة التاريخية.",
    };
  }

  await supabase.from("activity_log").insert({
    actor_id: profile.id,
    entity_type: "article",
    entity_id: input.articleId,
    action: "updated",
    metadata: { restored_revision_version: rev.version },
  });

  if (existing.status === "published") {
    revalidateEditorialContent({
      slug: existing.slug,
      affectsFrontpage: true,
      affectsArticlesList: true,
    });
  }

  revalidatePath(`/studio/articles/${input.articleId}`);
  return {
    ok: true,
    version: updated.version,
    restored: {
      title,
      subtitle,
      excerpt,
      content_json: contentJson as Record<string, unknown>,
      readingTimeMin,
    },
  };
}
