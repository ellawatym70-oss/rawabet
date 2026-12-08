import { cacheLife, cacheTag } from "next/cache";
import type { EditorialArticleType } from "@/components/ui/Badge";
import { CACHE_TAGS } from "@/lib/cache/tags";
import { getMediaPublicUrl } from "@/lib/editorial/media-url";
import type {
  ArticleSeoMeta,
  ArticleTypeData,
  AuthorRole,
  SourceKind,
} from "@/lib/editorial/types";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import {
  ARTICLE_PUBLIC_COLUMNS,
  getPublicArticleCoverUrl,
  hydratePublicArticles,
  type PublicArticleSummary,
  type PublicTopicItem,
  type RawPublicArticleRow,
} from "./queries";

export interface PublicArticleAuthor {
  id: string;
  fullName: string;
  slug: string;
  bio: string;
  avatarUrl: string | null;
  authorRole: AuthorRole;
}

export interface PublicArticleMedia {
  id: string;
  url: string;
  altText: string;
  caption: string;
  credit: string;
  focalX: number;
  focalY: number;
  width: number | null;
  height: number | null;
}

export interface PublicArticleSource {
  id: string;
  kind: SourceKind;
  title: string;
  publisher: string;
  url: string | null;
  publishedDate: string | null;
  note: string;
}

export interface PublicArticleCorrection {
  id: string;
  version: number;
  changeSummary: string;
  createdAt: string;
}

export interface PublicArticleTag {
  id: string;
  name: string;
  slug: string;
}

export interface PublicCollectionContext {
  id: string;
  slug: string;
  title: string;
  position: number;
  totalItems: number;
  prevArticle: { slug: string; title: string } | null;
  nextArticle: { slug: string; title: string } | null;
}

export interface PublicArticleDetail {
  id: string;
  slug: string;
  type: EditorialArticleType;
  kicker: string;
  title: string;
  subtitle: string;
  excerpt: string;
  contentJson: Record<string, unknown>;
  publishedAt: string | null;
  updatedAt: string;
  readingTimeMin: number;
  factsReviewed: boolean;
  typeData: ArticleTypeData;
  seoMeta: ArticleSeoMeta;
  coverMedia: PublicArticleMedia | null;
  guestMediaUrl: string | null;
  authors: PublicArticleAuthor[];
  factCheckers: PublicArticleAuthor[];
  angles: PublicTopicItem[];
  tags: PublicArticleTag[];
  sources: PublicArticleSource[];
  publicCorrections: PublicArticleCorrection[];
  collectionContext: PublicCollectionContext | null;
  relatedArticles: PublicArticleSummary[];
}

export interface SitemapArticleEntry {
  slug: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface RssArticleEntry {
  slug: string;
  title: string;
  subtitle: string;
  excerpt: string;
  type: EditorialArticleType;
  publishedAt: string | null;
}

function asObject(val: unknown): Record<string, unknown> {
  return val && typeof val === "object" && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {};
}

/**
 * Fetches a full published article by slug with safe public_authors, media,
 * sources, public corrections, parent collection prev/next, and related items.
 */
export async function getPublishedArticleBySlug(
  slug: string
): Promise<PublicArticleDetail | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.articles, CACHE_TAGS.article(slug));

  const [article, footer] = await Promise.all([getPublishedReadingArticle(slug), getPublishedArticleFooter(slug)]);
  return article && footer ? { ...article, ...footer } : null;
}

export type ArticleFooterData = Pick<PublicArticleDetail,
  "angles" | "tags" | "sources" | "publicCorrections" | "collectionContext" | "relatedArticles">;
export type ReadingArticle = Omit<PublicArticleDetail, keyof ArticleFooterData>;

export async function getPublishedReadingArticle(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.articles, CACHE_TAGS.article(slug));
  return (await loadReadingArticle(createPublicClient(), { slug }))?.article ?? null;
}

export async function getPublishedArticleFooter(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.articles, CACHE_TAGS.article(slug));
  const supabase = createPublicClient();
  const { data } = await supabase.from("articles").select("id, type").eq("slug", slug).eq("status", "published").maybeSingle();
  return data ? loadArticleFooter(supabase, data) : null;
}

export async function loadReviewReaderArticle(id: string) {
  const supabase = await createClient();
  const result = await loadReadingArticle(supabase, { id });
  if (!result) return null;
  const footer = await loadArticleFooter(supabase, result.article);
  return { version: result.version, article: { ...result.article, ...footer } };
}

async function loadReadingArticle(
  supabase: ReturnType<typeof createPublicClient>,
  locator: { slug: string } | { id: string },
): Promise<{ article: ReadingArticle; version: number } | null> {
  const query = supabase
    .from("articles")
    .select(
      "id, slug, type, kicker, title, subtitle, excerpt, content_json, cover_media_id, published_at, updated_at, reading_time_min, facts_reviewed, type_data, seo_meta, created_by, version"
    );
  const { data: article } = await ("slug" in locator
    ? query.eq("slug", locator.slug).eq("status", "published")
    : query.eq("id", locator.id).eq("status", "in_review").is("trashed_at", null)).maybeSingle();

  if (!article) {
    return null;
  }

  const typeData = asObject(article.type_data) as ArticleTypeData;
  const seoMeta = asObject(article.seo_meta) as ArticleSeoMeta;
  const guestMediaId =
    article.type === "interview" &&
    typeof typeData.guest_media_id === "string" &&
    typeData.guest_media_id.trim().length > 0
      ? typeData.guest_media_id.trim()
      : null;

  const [
    coverRes,
    guestRes,
    authorsLinkRes,
  ] = await Promise.all([
    article.cover_media_id
      ? supabase
          .from("media")
          .select(
            "id, storage_path, alt_text, caption, credit, focal_x, focal_y, width, height"
          )
          .eq("id", article.cover_media_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    guestMediaId
      ? supabase
          .from("media")
          .select("id, storage_path")
          .eq("id", guestMediaId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from("article_authors")
      .select("user_id, author_role, sort_order")
      .eq("article_id", article.id)
      .order("sort_order", { ascending: true }),
  ]);

  // Authors + Fact Checkers via public_authors view (never reads profiles email)
  const rawLinks = authorsLinkRes.data ?? [];
  const orderedLinks: Array<{ user_id: string; author_role: AuthorRole }> =
    rawLinks.length > 0
      ? rawLinks.map((l) => ({
          user_id: l.user_id,
          author_role: l.author_role,
        }))
      : article.created_by
        ? [{ user_id: article.created_by, author_role: "primary" }]
        : [];

  const uniqueAuthorIds = Array.from(
    new Set(orderedLinks.map((l) => l.user_id))
  );

  const authorProfileMap = new Map<
    string,
    {
      id: string;
      fullName: string;
      slug: string;
      bio: string;
      avatarMediaId: string | null;
    }
  >();

  if (uniqueAuthorIds.length > 0) {
    const { data: publicAuthorRows } = await supabase
      .from("public_authors")
      .select("id, full_name, slug, bio, avatar_media_id")
      .in("id", uniqueAuthorIds);

    for (const row of publicAuthorRows ?? []) {
      if (!row.id) continue;
      authorProfileMap.set(row.id, {
        id: row.id,
        fullName: row.full_name?.trim() || "كاتب في روابط",
        slug: row.slug?.trim() || row.id,
        bio: row.bio?.trim() || "",
        avatarMediaId: row.avatar_media_id ?? null,
      });
    }
  }

  const avatarIds = Array.from(
    new Set(
      Array.from(authorProfileMap.values())
        .map((a) => a.avatarMediaId)
        .filter((v): v is string => typeof v === "string" && v.length > 0)
    )
  );
  const avatarUrlMap = new Map<string, string>();
  if (avatarIds.length > 0) {
    const { data: avRows } = await supabase
      .from("media")
      .select("id, storage_path")
      .in("id", avatarIds);
    for (const av of avRows ?? []) {
      avatarUrlMap.set(av.id, getMediaPublicUrl(av.storage_path));
    }
  }

  const authors: PublicArticleAuthor[] = [];
  const factCheckers: PublicArticleAuthor[] = [];
  for (const link of orderedLinks) {
    const prof = authorProfileMap.get(link.user_id);
    if (!prof) continue;
    const item: PublicArticleAuthor = {
      id: prof.id,
      fullName: prof.fullName,
      slug: prof.slug,
      bio: prof.bio,
      avatarUrl: prof.avatarMediaId
        ? (avatarUrlMap.get(prof.avatarMediaId) ?? null)
        : null,
      authorRole: link.author_role,
    };
    if (link.author_role === "fact_checker") {
      factCheckers.push(item);
    } else {
      authors.push(item);
    }
  }

  const coverRow = coverRes.data;
  const coverMedia: PublicArticleMedia | null = coverRow
    ? {
        id: coverRow.id,
        url: getPublicArticleCoverUrl(coverRow.storage_path),
        altText: coverRow.alt_text || article.title,
        caption: coverRow.caption ?? "",
        credit: coverRow.credit ?? "",
        focalX: Number.isFinite(coverRow.focal_x) ? coverRow.focal_x : 0.5,
        focalY: Number.isFinite(coverRow.focal_y) ? coverRow.focal_y : 0.5,
        width: coverRow.width,
        height: coverRow.height,
      }
    : null;

  const guestMediaUrl = guestRes.data
    ? getMediaPublicUrl(guestRes.data.storage_path)
    : typeof typeData.guest_media_url === "string" &&
        typeData.guest_media_url.trim().length > 0
      ? typeData.guest_media_url.trim()
      : null;

  return { version: article.version, article: {
    id: article.id,
    slug: article.slug,
    type: article.type,
    kicker: article.kicker ?? "",
    title: article.title,
    subtitle: article.subtitle ?? "",
    excerpt: article.excerpt ?? "",
    contentJson: asObject(article.content_json),
    publishedAt: article.published_at,
    updatedAt: article.updated_at,
    readingTimeMin: Math.max(1, article.reading_time_min || 1),
    factsReviewed: Boolean(article.facts_reviewed),
    typeData,
    seoMeta,
    coverMedia,
    guestMediaUrl,
    authors,
    factCheckers,
  } };
}

async function loadArticleFooter(
  supabase: ReturnType<typeof createPublicClient>,
  article: Pick<ReadingArticle, "id" | "type">,
): Promise<ArticleFooterData> {
  const [
    anglesRes,
    tagsRes,
    sourcesRes,
    revisionsRes,
    collectionLinkRes,
    sameTypeRelatedRes,
  ] = await Promise.all([
    supabase
      .from("article_angles")
      .select("angles(id, name, slug, sort_order)")
      .eq("article_id", article.id),
    supabase
      .from("article_tags")
      .select("tags(id, name, slug)")
      .eq("article_id", article.id),
    supabase
      .from("sources")
      .select("id, kind, title, publisher, url, published_date, note, sort_order")
      .eq("article_id", article.id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("article_revisions")
      .select("id, version, change_summary, created_at")
      .eq("article_id", article.id)
      .eq("is_public_correction", true)
      .order("created_at", { ascending: false }),
    supabase
      .from("collection_items")
      .select("collection_id, collections!inner(id, slug, title, status)")
      .eq("article_id", article.id)
      .eq("collections.status", "published")
      .limit(1)
      .maybeSingle(),
    supabase
      .from("articles")
      .select(ARTICLE_PUBLIC_COLUMNS)
      .eq("status", "published")
      .eq("type", article.type)
      .neq("id", article.id)
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(3),
  ]);

  // Angles & Tags
  const angles: PublicTopicItem[] = [];
  for (const row of anglesRes.data ?? []) {
    const ang = row.angles as unknown as PublicTopicItem | null;
    if (ang && ang.id && ang.name && ang.slug) {
      angles.push(ang);
    }
  }
  angles.sort((a, b) => a.sort_order - b.sort_order);

  const tags: PublicArticleTag[] = [];
  for (const row of tagsRes.data ?? []) {
    const t = row.tags as unknown as PublicArticleTag | null;
    if (t && t.id && t.name && t.slug) {
      tags.push(t);
    }
  }

  // Collection prev/next navigation
  let collectionContext: PublicCollectionContext | null = null;
  const colMeta = collectionLinkRes.data?.collections as unknown as {
    id: string;
    slug: string;
    title: string;
  } | null;

  if (colMeta && colMeta.id) {
    const { data: colItems } = await supabase
      .from("collection_items")
      .select("article_id, sort_order, articles!inner(id, slug, title, status)")
      .eq("collection_id", colMeta.id)
      .eq("articles.status", "published")
      .order("sort_order", { ascending: true });

    const publishedPeers = (colItems ?? [])
      .map((ci) => {
        const art = ci.articles as unknown as {
          id: string;
          slug: string;
          title: string;
        } | null;
        return art ? { id: art.id, slug: art.slug, title: art.title } : null;
      })
      .filter((x): x is { id: string; slug: string; title: string } =>
        Boolean(x)
      );

    const idx = publishedPeers.findIndex((p) => p.id === article.id);
    if (idx !== -1) {
      collectionContext = {
        id: colMeta.id,
        slug: colMeta.slug,
        title: colMeta.title,
        position: idx + 1,
        totalItems: publishedPeers.length,
        prevArticle:
          idx > 0
            ? {
                slug: publishedPeers[idx - 1]!.slug,
                title: publishedPeers[idx - 1]!.title,
              }
            : null,
        nextArticle:
          idx < publishedPeers.length - 1
            ? {
                slug: publishedPeers[idx + 1]!.slug,
                title: publishedPeers[idx + 1]!.title,
              }
            : null,
      };
    }
  }

  // Related articles (same type, topped up from shared angle / recent if needed, max 3)
  let rawRelated = (sameTypeRelatedRes.data ?? []) as RawPublicArticleRow[];
  if (rawRelated.length < 3) {
    const excludeIds = [article.id, ...rawRelated.map((r) => r.id)];
    const { data: fallbackRel } = await supabase
      .from("articles")
      .select(ARTICLE_PUBLIC_COLUMNS)
      .eq("status", "published")
      .not("id", "in", `(${excludeIds.join(",")})`)
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(3 - rawRelated.length);

    rawRelated = [
      ...rawRelated,
      ...((fallbackRel ?? []) as RawPublicArticleRow[]),
    ];
  }
  const relatedArticles = await hydratePublicArticles(rawRelated.slice(0, 3));

  return {
    angles,
    tags,
    sources: (sourcesRes.data ?? []).map((s) => ({
      id: s.id,
      kind: s.kind,
      title: s.title,
      publisher: s.publisher ?? "",
      url: s.url ?? null,
      publishedDate: s.published_date ?? null,
      note: s.note ?? "",
    })),
    publicCorrections: (revisionsRes.data ?? []).map((rev) => ({
      id: rev.id,
      version: rev.version,
      changeSummary: rev.change_summary,
      createdAt: rev.created_at,
    })),
    collectionContext,
    relatedArticles,
  };
}

/**
 * Resolves an old article slug from article_slug_redirects to a published
 * target slug, returning null if no active redirect exists.
 */
export async function getPublishedRedirectSlug(
  oldSlug: string
): Promise<string | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.articles, CACHE_TAGS.article(oldSlug));

  const supabase = createPublicClient();
  const { data } = await supabase
    .from("article_slug_redirects")
    .select("old_slug, articles!inner(slug, status)")
    .eq("old_slug", oldSlug)
    .eq("articles.status", "published")
    .maybeSingle();

  const target = data?.articles as unknown as { slug: string } | null;
  if (!target?.slug || target.slug === oldSlug) {
    return null;
  }
  return target.slug;
}

/**
 * Lightweight sitemap query for all published articles (zero content_json).
 */
export async function getAllPublishedArticleSlugsForSitemap(): Promise<
  SitemapArticleEntry[]
> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.articles);

  const supabase = createPublicClient();
  const { data } = await supabase
    .from("articles")
    .select("slug, updated_at, published_at")
    .eq("status", "published")
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(1000);

  return (data ?? []).map((row) => ({
    slug: row.slug,
    updatedAt: row.updated_at,
    publishedAt: row.published_at,
  }));
}

/**
 * Lightweight RSS feed query for latest published articles (zero content_json).
 */
export async function getLatestPublishedArticlesForRss(
  limit = 20
): Promise<RssArticleEntry[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.articles);

  const supabase = createPublicClient();
  const { data } = await supabase
    .from("articles")
    .select("slug, title, subtitle, excerpt, type, published_at")
    .eq("status", "published")
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(limit);

  return (data ?? []).map((row) => ({
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle ?? "",
    excerpt: row.excerpt ?? "",
    type: row.type,
    publishedAt: row.published_at,
  }));
}
