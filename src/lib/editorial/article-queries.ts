import type { EditorialProfile } from "@/lib/auth/rbac";
import type {
  ArticleSeoMeta,
  ArticleSourceInput,
  ArticleTypeData,
  EditableArticlePayload,
  MediaAssetRow,
  TaxonomyAngle,
  TaxonomyAxis,
} from "@/lib/editorial/types";
import { createClient } from "@/lib/supabase/server";

export interface LoadedStudioTaxonomy {
  axes: TaxonomyAxis[];
  angles: TaxonomyAngle[];
}

export async function loadStudioTaxonomy(): Promise<LoadedStudioTaxonomy> {
  const supabase = await createClient();
  const [axesRes, anglesRes] = await Promise.all([
    supabase
      .from("axes")
      .select("id, name, slug, sort_order")
      .order("sort_order", { ascending: true }),
    supabase
      .from("angles")
      .select("id, name, slug, sort_order")
      .order("sort_order", { ascending: true }),
  ]);

  return {
    axes: axesRes.data ?? [],
    angles: anglesRes.data ?? [],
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
      "id, type, status, title, subtitle, excerpt, slug, content_json, cover_media_id, reading_time_min, type_data, seo_meta, version, created_by, updated_at"
    )
    .eq("id", articleId)
    .maybeSingle();

  if (error || !row) {
    return null;
  }

  const [authorsRes, axesRes, anglesRes, tagsRes, sourcesRes, coverRes] =
    await Promise.all([
      supabase
        .from("article_authors")
        .select("user_id")
        .eq("article_id", articleId),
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
    ]);

  const isCoAuthor = (authorsRes.data ?? []).some(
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
      axisIds: (axesRes.data ?? []).map((a) => a.axis_id),
      angleIds: (anglesRes.data ?? []).map((a) => a.angle_id),
      tags: tagNames,
      sources,
      coverMedia: coverRes.data ?? null,
    },
  };
}
