import type { EditorialProfile, UserRole } from "@/lib/auth/rbac";
import type {
  ArticleRevisionItem,
  ArticleSeoMeta,
  ArticleSourceInput,
  ArticleTypeData,
  AuthorAssignment,
  AuthorRole,
  EditableArticlePayload,
  EditorialTeamOption,
  MediaAssetRow,
  ReviewNoteItem,
  TaxonomyAngle,
  TaxonomyAxis,
} from "@/lib/editorial/types";
import { createClient } from "@/lib/supabase/server";

export interface LoadedStudioTaxonomy {
  axes: TaxonomyAxis[];
  angles: TaxonomyAngle[];
  teamMembers: EditorialTeamOption[];
}

export async function loadStudioTaxonomy(): Promise<LoadedStudioTaxonomy> {
  const supabase = await createClient();
  const [axesRes, anglesRes, profilesRes] = await Promise.all([
    supabase
      .from("axes")
      .select("id, name, slug, sort_order")
      .order("sort_order", { ascending: true }),
    supabase
      .from("angles")
      .select("id, name, slug, sort_order")
      .order("sort_order", { ascending: true }),
    supabase
      .from("profiles")
      .select("id, full_name, role, can_review_facts")
      .eq("is_active", true)
      .in("role", ["admin", "editor_in_chief", "editor", "writer"])
      .order("full_name", { ascending: true }),
  ]);

  return {
    axes: axesRes.data ?? [],
    angles: anglesRes.data ?? [],
    teamMembers: (profilesRes.data ?? []).map((p) => ({
      id: p.id,
      full_name: p.full_name || "عضو تحرير",
      role: p.role as UserRole,
      can_review_facts: p.can_review_facts,
    })),
  };
}

export interface LoadedArticleResult {
  article: EditableArticlePayload;
  isCoAuthor: boolean;
}

export async function loadEditableArticle(
  articleId: string,
  profile: EditorialProfile
): Promise<LoadedArticleResult | null> {
  const supabase = await createClient();

  const { data: row, error } = await supabase
    .from("articles")
    .select(
      "id, type, status, kicker, title, subtitle, excerpt, slug, content_json, cover_media_id, reading_time_min, type_data, seo_meta, version, created_by, updated_at, published_at, scheduled_at, facts_reviewed, facts_reviewed_at, facts_reviewed_by, is_demo"
    )
    .eq("id", articleId)
    .maybeSingle();

  if (error || !row) {
    return null;
  }

  const [
    authorsRes,
    axesRes,
    anglesRes,
    tagsRes,
    sourcesRes,
    coverRes,
    notesRes,
    revisionsRes,
  ] = await Promise.all([
    supabase
      .from("article_authors")
      .select("user_id, author_role, sort_order")
      .eq("article_id", articleId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("article_axes")
      .select("axis_id")
      .eq("article_id", articleId),
    supabase
      .from("article_angles")
      .select("angle_id")
      .eq("article_id", articleId),
    supabase
      .from("article_tags")
      .select("tag_id, tags(name)")
      .eq("article_id", articleId),
    supabase
      .from("sources")
      .select(
        "id, kind, title, publisher, url, published_date, note, sort_order"
      )
      .eq("article_id", articleId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    row.cover_media_id
      ? supabase
          .from("media")
          .select(
            "id, storage_path, mime_type, size_bytes, width, height, alt_text, caption, credit, license, focal_x, focal_y, uploaded_by, created_at, updated_at"
          )
          .eq("id", row.cover_media_id)
          .maybeSingle()
      : Promise.resolve({ data: null as MediaAssetRow | null, error: null }),
    supabase
      .from("review_notes")
      .select(
        "id, author_id, block_id, body, status, resolved_by, resolved_at, created_at"
      )
      .eq("article_id", articleId)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("article_revisions")
      .select(
        "id, editor_id, version, snapshot_json, change_summary, is_public_correction, created_at"
      )
      .eq("article_id", articleId)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const rawAuthors = authorsRes.data ?? [];
  const rawNotes = notesRes.data ?? [];
  const rawRevisions = revisionsRes.data ?? [];

  const profileIdsToResolve = Array.from(
    new Set([
      ...rawAuthors.map((a) => a.user_id),
      ...rawNotes.map((n) => n.author_id),
      ...rawRevisions
        .map((r) => r.editor_id)
        .filter((v): v is string => typeof v === "string"),
    ])
  );

  const profileNameMap = new Map<string, string>();
  if (profileIdsToResolve.length > 0) {
    const { data: resolvedProfiles } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", profileIdsToResolve);
    for (const p of resolvedProfiles ?? []) {
      profileNameMap.set(p.id, p.full_name || "عضو تحرير");
    }
  }

  const authors: AuthorAssignment[] = rawAuthors.map((a, idx) => ({
    user_id: a.user_id,
    full_name: profileNameMap.get(a.user_id) ?? "كاتب في روابط",
    author_role: a.author_role as AuthorRole,
    sort_order: a.sort_order ?? idx,
  }));

  const reviewNotes: ReviewNoteItem[] = rawNotes.map((n) => ({
    id: n.id,
    author_id: n.author_id,
    author_name: profileNameMap.get(n.author_id) ?? "محرر في روابط",
    block_id: n.block_id,
    body: n.body,
    status: n.status,
    resolved_by: n.resolved_by,
    resolved_at: n.resolved_at,
    created_at: n.created_at,
  }));

  const revisions: ArticleRevisionItem[] = rawRevisions.map((r) => ({
    id: r.id,
    editor_id: r.editor_id,
    editor_name: r.editor_id
      ? (profileNameMap.get(r.editor_id) ?? "محرر في روابط")
      : "النظام",
    version: r.version,
    snapshot_json:
      r.snapshot_json &&
      typeof r.snapshot_json === "object" &&
      !Array.isArray(r.snapshot_json)
        ? (r.snapshot_json as Record<string, unknown>)
        : {},
    change_summary: r.change_summary,
    is_public_correction: r.is_public_correction,
    created_at: r.created_at,
  }));

  const isCoAuthor = rawAuthors.some(
    (author) => author.user_id === profile.id
  );

  const tagNames: string[] = [];
  for (const item of tagsRes.data ?? []) {
    const tagRel = item.tags as { name?: string } | null;
    if (tagRel?.name) {
      tagNames.push(tagRel.name);
    }
  }

  const sources: ArticleSourceInput[] = (sourcesRes.data ?? []).map(
    (src, idx) => ({
      id: src.id,
      kind: src.kind,
      title: src.title,
      publisher: src.publisher,
      url: src.url,
      published_date: src.published_date,
      note: src.note,
      sort_order: src.sort_order ?? idx,
    })
  );

  const contentJson =
    row.content_json &&
    typeof row.content_json === "object" &&
    !Array.isArray(row.content_json)
      ? (row.content_json as Record<string, unknown>)
      : { type: "doc", content: [{ type: "paragraph" }] };

  const typeData =
    row.type_data &&
    typeof row.type_data === "object" &&
    !Array.isArray(row.type_data)
      ? (row.type_data as ArticleTypeData)
      : {};

  const seoMeta =
    row.seo_meta &&
    typeof row.seo_meta === "object" &&
    !Array.isArray(row.seo_meta)
      ? (row.seo_meta as ArticleSeoMeta)
      : {};

  return {
    isCoAuthor,
    article: {
      id: row.id,
      type: row.type,
      status: row.status,
      kicker: row.kicker ?? "",
      title: row.title,
      subtitle: row.subtitle,
      excerpt: row.excerpt,
      slug: row.slug,
      content_json: contentJson,
      cover_media_id: row.cover_media_id,
      reading_time_min: row.reading_time_min,
      type_data: typeData,
      seo_meta: seoMeta,
      version: row.version,
      created_by: row.created_by,
      updated_at: row.updated_at,
      published_at: row.published_at,
      scheduled_at: row.scheduled_at,
      facts_reviewed: row.facts_reviewed,
      facts_reviewed_at: row.facts_reviewed_at,
      facts_reviewed_by: row.facts_reviewed_by,
      is_demo: row.is_demo,
      hasAuthor: authors.length > 0 || Boolean(row.created_by),
      authors,
      axisIds: (axesRes.data ?? []).map((a) => a.axis_id),
      angleIds: (anglesRes.data ?? []).map((a) => a.angle_id),
      tags: tagNames,
      sources,
      coverMedia: coverRes.data ?? null,
      reviewNotes,
      revisions,
    },
  };
}
