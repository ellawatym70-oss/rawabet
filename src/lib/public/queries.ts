import { cacheLife, cacheTag } from "next/cache";
import type { EditorialArticleType } from "@/components/ui/Badge";
import { CACHE_TAGS } from "@/lib/cache/tags";
import { getBundledDemoCoverPath } from "@/lib/editorial/demo-seed";
import { getMediaPublicUrl } from "@/lib/editorial/media-url";
import {
  buildPublicNavigation,
  type BuiltPublicNavigation,
  type JournalisticSectionType,
  type NumeralStyle,
  type PublicNavCounts,
} from "@/lib/format/arabic";
import { createPublicClient } from "@/lib/supabase/public";
import { ARTICLE_PUBLIC_COLUMNS, getCollectionArticlePage } from "./collection-page";
export { ARTICLE_PUBLIC_COLUMNS } from "./collection-page";

export function getPublicArticleCoverUrl(storagePath: string): string {
  const localPath = process.env.RAWABET_PREVIEW_LOCAL_COVERS === "1"
    ? getBundledDemoCoverPath(storagePath)
    : undefined;
  return localPath ?? getMediaPublicUrl(storagePath);
}

export interface RawPublicArticleRow {
  id: string;
  slug: string;
  type: EditorialArticleType;
  kicker: string;
  title: string;
  subtitle: string;
  excerpt: string;
  cover_media_id: string | null;
  published_at: string | null;
  reading_time_min: number;
  created_by?: string;
}

export interface PublicArticleSummary {
  id: string;
  slug: string;
  type: EditorialArticleType;
  kicker: string;
  title: string;
  subtitle: string;
  excerpt: string;
  publishedAt: string | null;
  readingTimeMin: number;
  coverImageUrl: string | null;
  coverAltText: string;
  coverFocalX: number;
  coverFocalY: number;
  author: {
    id: string;
    fullName: string;
    slug: string;
  } | null;
  primaryTopic: {
    name: string;
    slug: string;
  } | null;
}

export interface PublicTopicItem {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
}

export interface PublicCollectionSummary {
  id: string;
  slug: string;
  title: string;
  intro: string;
  publishedAt: string | null;
  itemCount: number;
  coverImageUrl: string | null;
  coverAltText: string;
}

export interface PublicAuthorProfile {
  id: string;
  fullName: string;
  slug: string;
  bio: string;
  avatarUrl: string | null;
  avatarAlt: string;
  publishedCount: number;
}

export interface PublicSiteSettings {
  siteNameAr: string;
  siteNameEn: string;
  taglineAr: string;
  numeralStyle: {
    article: NumeralStyle;
    studio: NumeralStyle;
  };
}

export interface HybridFrontpageData {
  hero: PublicArticleSummary | null;
  triad: PublicArticleSummary[];
  railArticles: PublicArticleSummary[];
  spotlightCollection: PublicCollectionSummary | null;
  spotlightInvestigation: PublicArticleSummary | null;
  stream: PublicArticleSummary[];
  hasPublishedContent: boolean;
}

export interface PaginatedArticlesResult {
  items: PublicArticleSummary[];
  totalCount: number;
  page: number;
  totalPages: number;
}

/**
 * Hydrates lightweight article rows with cover media, safe public_authors bylines,
 * and optional primary topic (angles) in batched queries without touching content_json.
 */
export async function hydratePublicArticles(
  rawRows: RawPublicArticleRow[],
  { verifyPublished = false }: { verifyPublished?: boolean } = {}
): Promise<PublicArticleSummary[]> {
  if (rawRows.length === 0) return [];

  const supabase = createPublicClient();
  const articleIds = rawRows.map((r) => r.id);
  const mediaIds = Array.from(
    new Set(
      rawRows
        .map((r) => r.cover_media_id)
        .filter((v): v is string => typeof v === "string" && v.length > 0)
    )
  );

  const [mediaRes, authorsLinkRes, anglesLinkRes, publishedRes] = await Promise.all([
    mediaIds.length > 0
      ? supabase
          .from("media")
          .select("id, storage_path, alt_text, focal_x, focal_y")
          .in("id", mediaIds)
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from("article_authors")
      .select("article_id, user_id, author_role, sort_order")
      .in("article_id", articleIds)
      .order("sort_order", { ascending: true }),
    supabase
      .from("article_angles")
      .select("article_id, angles(id, name, slug, sort_order)")
      .in("article_id", articleIds),
    verifyPublished
      ? supabase
          .from("articles")
          .select("id, created_by")
          .eq("status", "published")
          .in("id", articleIds)
      : null,
  ]);

  if (publishedRes?.error) throw publishedRes.error;
  const verifiedCreators = publishedRes
    ? new Map(publishedRes.data.map((row) => [row.id, row.created_by]))
    : null;
  const visibleRows = verifiedCreators
    ? rawRows.filter((row) => verifiedCreators.has(row.id))
    : rawRows;

  const primaryAuthorIdByArticle = new Map<string, string>();
  for (const link of authorsLinkRes.data ?? []) {
    if (
      !primaryAuthorIdByArticle.has(link.article_id) &&
      link.author_role !== "fact_checker"
    ) {
      primaryAuthorIdByArticle.set(link.article_id, link.user_id);
    }
  }
  for (const row of visibleRows) {
    const creatorId = verifiedCreators?.get(row.id) ?? row.created_by;
    if (!primaryAuthorIdByArticle.has(row.id) && creatorId) {
      primaryAuthorIdByArticle.set(row.id, creatorId);
    }
  }

  const uniqueAuthorIds = Array.from(new Set(primaryAuthorIdByArticle.values()));
  const publicAuthorMap = new Map<
    string,
    { id: string; fullName: string; slug: string }
  >();

  if (uniqueAuthorIds.length > 0) {
    const { data: authorRows } = await supabase
      .from("public_authors")
      .select("id, full_name, slug")
      .in("id", uniqueAuthorIds);

    for (const a of authorRows ?? []) {
      if (!a.id) continue;
      publicAuthorMap.set(a.id, {
        id: a.id,
        fullName: a.full_name?.trim() || "هيئة تحرير روابط",
        slug: a.slug?.trim() || a.id,
      });
    }
  }

  const mediaMap = new Map(
    (mediaRes.data ?? []).map((m) => [
      m.id,
      {
        url: getPublicArticleCoverUrl(m.storage_path),
        alt: m.alt_text,
        focalX: Number.isFinite(m.focal_x) ? m.focal_x : 0.5,
        focalY: Number.isFinite(m.focal_y) ? m.focal_y : 0.5,
      },
    ])
  );

  const topicMap = new Map<string, { name: string; slug: string }>();
  for (const row of anglesLinkRes.data ?? []) {
    if (topicMap.has(row.article_id)) continue;
    const rawAngle = row.angles as unknown as {
      name: string;
      slug: string;
    } | null;
    if (rawAngle && rawAngle.name && rawAngle.slug) {
      topicMap.set(row.article_id, {
        name: rawAngle.name,
        slug: rawAngle.slug,
      });
    }
  }

  return visibleRows.map((row) => {
    const cover = row.cover_media_id ? mediaMap.get(row.cover_media_id) : null;
    const authorId = primaryAuthorIdByArticle.get(row.id);
    const author = authorId ? (publicAuthorMap.get(authorId) ?? null) : null;

    return {
      id: row.id,
      slug: row.slug,
      type: row.type,
      kicker: row.kicker ?? "",
      title: row.title,
      subtitle: row.subtitle ?? "",
      excerpt: row.excerpt ?? "",
      publishedAt: row.published_at,
      readingTimeMin: Math.max(1, row.reading_time_min || 1),
      coverImageUrl: cover?.url ?? null,
      coverAltText: cover?.alt || row.title,
      coverFocalX: cover?.focalX ?? 0.5,
      coverFocalY: cover?.focalY ?? 0.5,
      author,
      primaryTopic: topicMap.get(row.id) ?? null,
    };
  });
}

export async function getPublicSiteSettings(): Promise<PublicSiteSettings> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.settings);

  const supabase = createPublicClient();
  const { data } = await supabase
    .from("site_settings")
    .select("key, value")
    .in("key", ["site_name", "tagline", "numeral_style"]);

  const map = new Map<string, Record<string, unknown>>();
  for (const row of data ?? []) {
    if (row.value && typeof row.value === "object" && !Array.isArray(row.value)) {
      map.set(row.key, row.value as Record<string, unknown>);
    }
  }

  const siteName = map.get("site_name") ?? {};
  const tagline = map.get("tagline") ?? {};
  const numerals = map.get("numeral_style") ?? {};

  return {
    siteNameAr: typeof siteName.ar === "string" ? siteName.ar : "روابط",
    siteNameEn: typeof siteName.en === "string" ? siteName.en : "Rawabet",
    taglineAr: typeof tagline.ar === "string" ? tagline.ar : "ما الذي انقطع؟",
    numeralStyle: {
      article: numerals.article === "western" ? "western" : "arabic_indic",
      studio: numerals.studio === "arabic_indic" ? "arabic_indic" : "western",
    },
  };
}

export async function getPublicNavigationData(): Promise<
  BuiltPublicNavigation & { counts: PublicNavCounts }
> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.articles, CACHE_TAGS.collections);

  const supabase = createPublicClient();

  const [storiesRes, interviewsRes, dataReportsRes, collectionsRes] =
    await Promise.all([
      supabase
        .from("articles")
        .select("id", { count: "exact", head: true })
        .eq("status", "published")
        .eq("type", "story"),
      supabase
        .from("articles")
        .select("id", { count: "exact", head: true })
        .eq("status", "published")
        .eq("type", "interview"),
      supabase
        .from("articles")
        .select("id", { count: "exact", head: true })
        .eq("status", "published")
        .eq("type", "data_report"),
      supabase
        .from("collections")
        .select("id", { count: "exact", head: true })
        .eq("status", "published"),
    ]);

  const counts: PublicNavCounts = {
    story: storiesRes.count ?? 0,
    interview: interviewsRes.count ?? 0,
    data_report: dataReportsRes.count ?? 0,
    collections: collectionsRes.count ?? 0,
  };

  return {
    ...buildPublicNavigation(counts),
    counts,
  };
}

export async function getPublicTopics(): Promise<PublicTopicItem[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.taxonomy);

  const supabase = createPublicClient();
  const { data } = await supabase
    .from("angles")
    .select("id, name, slug, sort_order")
    .order("sort_order", { ascending: true });

  return data ?? [];
}

/**
 * Returns only topics (angles) that actually have >= 1 published article
 * inside the specified journalistic section.
 */
export async function getActiveTopicsForSection(
  type: JournalisticSectionType
): Promise<PublicTopicItem[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.articles, CACHE_TAGS.taxonomy, CACHE_TAGS.section(type));

  const supabase = createPublicClient();
  const { data: articleRows } = await supabase
    .from("articles")
    .select("id")
    .eq("status", "published")
    .eq("type", type);

  const articleIds = (articleRows ?? []).map((r) => r.id);
  if (articleIds.length === 0) return [];

  const { data: links } = await supabase
    .from("article_angles")
    .select("angles(id, name, slug, sort_order)")
    .in("article_id", articleIds);

  const seen = new Map<string, PublicTopicItem>();
  for (const row of links ?? []) {
    const ang = row.angles as unknown as PublicTopicItem | null;
    if (ang && ang.id && ang.name && ang.slug && !seen.has(ang.id)) {
      seen.set(ang.id, ang);
    }
  }

  return Array.from(seen.values()).sort(
    (a, b) => a.sort_order - b.sort_order
  );
}

export async function getPublicTopicBySlug(
  slug: string
): Promise<PublicTopicItem | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.taxonomy);

  const supabase = createPublicClient();
  const { data } = await supabase
    .from("angles")
    .select("id, name, slug, sort_order")
    .eq("slug", slug)
    .maybeSingle();

  return data ?? null;
}

async function getFrontpageSlots() {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.frontpage);
  const { data } = await createPublicClient().from("frontpage_slots").select("slot_key, article_id, collection_id");
  return data ?? [];
}

export async function getFrontpageSelection() {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.frontpage, CACHE_TAGS.articles, CACHE_TAGS.collections);

  const supabase = createPublicClient();

  const [slots, latestRes] = await Promise.all([
    getFrontpageSlots(),
    supabase
      .from("articles")
      .select(ARTICLE_PUBLIC_COLUMNS)
      .eq("status", "published")
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("id", { ascending: true })
      .limit(36),
  ]);

  const slotByKey = new Map(slots.map((s) => [s.slot_key, s]));

  const latestRaw = (latestRes.data ?? []) as RawPublicArticleRow[];
  const latestMap = new Map(latestRaw.map((r) => [r.id, r]));

  const extraSlottedIds = Array.from(
    new Set(
      slots
        .map((s) => s.article_id)
        .filter(
          (id): id is string =>
            typeof id === "string" && id.length > 0 && !latestMap.has(id)
        )
    )
  );

  let extraRaw: RawPublicArticleRow[] = [];
  if (extraSlottedIds.length > 0) {
    const { data: extraData } = await supabase
      .from("articles")
      .select(ARTICLE_PUBLIC_COLUMNS)
      .eq("status", "published")
      .in("id", extraSlottedIds);
    extraRaw = (extraData ?? []) as RawPublicArticleRow[];
  }

  const hydratedAll = await hydratePublicArticles([...latestRaw, ...extraRaw]);
  const hydratedById = new Map(hydratedAll.map((item) => [item.id, item]));
  const chronologicalAll = latestRaw
    .map((r) => hydratedById.get(r.id))
    .filter((item): item is PublicArticleSummary => Boolean(item));

  const usedIds = new Set<string>();

  // 1. Hero selection (manual override -> chronological first)
  const heroSlotId = slotByKey.get("hero")?.article_id ?? null;
  const hero: PublicArticleSummary | null =
    heroSlotId && hydratedById.has(heroSlotId)
      ? hydratedById.get(heroSlotId)!
      : (chronologicalAll[0] ?? null);

  if (hero) {
    usedIds.add(hero.id);
  }

  // 2. Triad (up to 3 items: manual triad_1..3 -> auto-filled chronologically without duplicates)
  const triad: PublicArticleSummary[] = [];
  for (const key of ["triad_1", "triad_2", "triad_3"] as const) {
    const slottedId = slotByKey.get(key)?.article_id ?? null;
    if (slottedId && !usedIds.has(slottedId) && hydratedById.has(slottedId)) {
      triad.push(hydratedById.get(slottedId)!);
      usedIds.add(slottedId);
    }
  }
  for (const candidate of chronologicalAll) {
    if (triad.length >= 3) break;
    if (!usedIds.has(candidate.id)) {
      triad.push(candidate);
      usedIds.add(candidate.id);
    }
  }

  // Build ordered deduplicated editorial rail: Hero -> Triad picks -> remaining chronological articles
  const railIds = new Set<string>();
  const railArticles: PublicArticleSummary[] = [];
  for (const item of [hero, ...triad, ...chronologicalAll]) {
    if (!item || railIds.has(item.id)) continue;
    railIds.add(item.id);
    railArticles.push(item);
  }

  return {
    hero, triad, railArticles: railArticles.slice(0, 16), chronologicalAll,
    featuredInvestigation: hydratedById.get(slotByKey.get("featured_investigation")?.article_id ?? "") ?? null,
    hasPublishedContent: chronologicalAll.length > 0,
  };
}

export async function getFrontpageSpotlight() {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.frontpage, CACHE_TAGS.collections, CACHE_TAGS.articles);
  const supabase = createPublicClient();
  const [slots, collectionsRes] = await Promise.all([
    getFrontpageSlots(),
    supabase
      .from("collections")
      .select("id, slug, title, intro, published_at, cover_media_id")
      .eq("status", "published")
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(6),
  ]);
  const publishedCollections = collectionsRes.data ?? [];
  const featuredColSlotId =
    slots.find(slot => slot.slot_key === "featured_collection")?.collection_id ?? null;
  const chosenColRow =
    (featuredColSlotId
      ? publishedCollections.find((c) => c.id === featuredColSlotId)
      : null) ?? publishedCollections[0] ?? null;

  let spotlightCollection: PublicCollectionSummary | null = null;
  if (chosenColRow) {
    const [countRes, coverRes] = await Promise.all([
      supabase
        .from("collection_items")
        .select("article_id", { count: "exact", head: true })
        .eq("collection_id", chosenColRow.id),
      chosenColRow.cover_media_id
        ? supabase
            .from("media")
            .select("storage_path, alt_text")
            .eq("id", chosenColRow.cover_media_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);

    spotlightCollection = {
      id: chosenColRow.id,
      slug: chosenColRow.slug,
      title: chosenColRow.title,
      intro: chosenColRow.intro,
      publishedAt: chosenColRow.published_at,
      itemCount: countRes.count ?? 0,
      coverImageUrl: coverRes.data
        ? getMediaPublicUrl(coverRes.data.storage_path)
        : null,
      coverAltText: coverRes.data?.alt_text || chosenColRow.title,
    };
  }

  return spotlightCollection;
}

// Preserve the complete public response for clients that request all sections.
export async function getHybridFrontpageData(): Promise<HybridFrontpageData> {
  const [selection, spotlightCollection] = await Promise.all([getFrontpageSelection(), getFrontpageSpotlight()]);
  const { hero, triad, railArticles, chronologicalAll, featuredInvestigation, hasPublishedContent } = selection;
  const usedIds = new Set([hero, ...triad].flatMap(item => item ? [item.id] : []));
  let spotlightInvestigation: PublicArticleSummary | null = null;

  if (
    featuredInvestigation && !usedIds.has(featuredInvestigation.id)
  ) {
    spotlightInvestigation = featuredInvestigation;
    usedIds.add(spotlightInvestigation.id);
  } else if (!spotlightCollection) {
    const latestInv = chronologicalAll.find(
      (a) => a.type === "investigation" && !usedIds.has(a.id)
    );
    if (latestInv) {
      spotlightInvestigation = latestInv;
      usedIds.add(latestInv.id);
    }
  }

  // 4. Chronological stream below with zero duplicates
  const stream = chronologicalAll
    .filter((a) => !usedIds.has(a.id))
    .slice(0, 16);

  return {
    hero,
    triad,
    railArticles,
    spotlightCollection: hasPublishedContent ? spotlightCollection : null,
    spotlightInvestigation,
    stream,
    hasPublishedContent,
  };
}

export async function getPublishedArticlesPage({
  page = 1,
  limit = 12,
  type,
  angleSlug,
  authorId,
}: {
  page?: number;
  limit?: number;
  type?: JournalisticSectionType;
  angleSlug?: string;
  authorId?: string;
}): Promise<PaginatedArticlesResult> {
  "use cache";
  cacheLife("minutes");
  cacheTag(
    CACHE_TAGS.articles,
    CACHE_TAGS.taxonomy,
    ...(type ? [CACHE_TAGS.section(type)] : [])
  );

  const safeLimit = Math.min(Math.max(limit, 1), 36);
  const safePage = Math.max(page, 1);
  const offset = (safePage - 1) * safeLimit;
  const supabase = createPublicClient();

  let allowedArticleIds: Set<string> | null = null;

  if (angleSlug) {
    const { data: angleRow } = await supabase
      .from("angles")
      .select("id")
      .eq("slug", angleSlug)
      .maybeSingle();

    if (!angleRow) {
      return { items: [], totalCount: 0, page: safePage, totalPages: 1 };
    }

    const { data: angleLinks } = await supabase
      .from("article_angles")
      .select("article_id")
      .eq("angle_id", angleRow.id);

    const ids = new Set((angleLinks ?? []).map((l) => l.article_id));
    if (ids.size === 0) {
      return { items: [], totalCount: 0, page: safePage, totalPages: 1 };
    }
    allowedArticleIds = ids;
  }

  if (authorId) {
    const [authLinksRes, createdRes] = await Promise.all([
      supabase
        .from("article_authors")
        .select("article_id")
        .eq("user_id", authorId),
      supabase
        .from("articles")
        .select("id")
        .eq("status", "published")
        .eq("created_by", authorId),
    ]);

    const authorIds = new Set<string>([
      ...(authLinksRes.data ?? []).map((l) => l.article_id),
      ...(createdRes.data ?? []).map((r) => r.id),
    ]);

    if (authorIds.size === 0) {
      return { items: [], totalCount: 0, page: safePage, totalPages: 1 };
    }

    if (allowedArticleIds === null) {
      allowedArticleIds = authorIds;
    } else {
      allowedArticleIds = new Set(
        Array.from(allowedArticleIds).filter((id) => authorIds.has(id))
      );
      if (allowedArticleIds.size === 0) {
        return { items: [], totalCount: 0, page: safePage, totalPages: 1 };
      }
    }
  }

  let query = supabase
    .from("articles")
    .select(ARTICLE_PUBLIC_COLUMNS, { count: "exact" })
    .eq("status", "published")
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("id", { ascending: true })
    .range(offset, offset + safeLimit - 1);

  if (type) {
    query = query.eq("type", type);
  }

  if (allowedArticleIds !== null) {
    query = query.in("id", Array.from(allowedArticleIds));
  }

  const { data, count, error } = await query;
  // PostgREST reports an offset beyond the result set as an unsatisfiable range.
  if (error && error.code !== "PGRST103") throw error;
  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / safeLimit));
  const items = await hydratePublicArticles(
    (data ?? []) as RawPublicArticleRow[]
  );

  return {
    items,
    totalCount,
    page: Math.min(safePage, totalPages),
    totalPages,
  };
}

export async function getPublishedCollections(): Promise<
  PublicCollectionSummary[]
> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.collections, CACHE_TAGS.articles);

  const supabase = createPublicClient();
  const { data: cols } = await supabase
    .from("collections")
    .select("id, slug, title, intro, published_at, cover_media_id")
    .eq("status", "published")
    .order("published_at", { ascending: false, nullsFirst: false });

  const rawCols = cols ?? [];
  if (rawCols.length === 0) return [];

  const colIds = rawCols.map((c) => c.id);
  const mediaIds = Array.from(
    new Set(
      rawCols
        .map((c) => c.cover_media_id)
        .filter((v): v is string => typeof v === "string")
    )
  );

  const [itemsRes, mediaRes] = await Promise.all([
    supabase
      .from("collection_items")
      .select("collection_id, article_id")
      .in("collection_id", colIds),
    mediaIds.length > 0
      ? supabase
          .from("media")
          .select("id, storage_path, alt_text")
          .in("id", mediaIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const countsMap = new Map<string, number>();
  for (const row of itemsRes.data ?? []) {
    countsMap.set(
      row.collection_id,
      (countsMap.get(row.collection_id) ?? 0) + 1
    );
  }
  const mediaMap = new Map(
    (mediaRes.data ?? []).map((m) => [
      m.id,
      { url: getMediaPublicUrl(m.storage_path), alt: m.alt_text },
    ])
  );

  return rawCols.map((c) => {
    const cover = c.cover_media_id ? mediaMap.get(c.cover_media_id) : null;
    return {
      id: c.id,
      slug: c.slug,
      title: c.title,
      intro: c.intro,
      publishedAt: c.published_at,
      itemCount: countsMap.get(c.id) ?? 0,
      coverImageUrl: cover?.url ?? null,
      coverAltText: cover?.alt || c.title,
    };
  });
}

export async function getPublishedCollectionRecord(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.collections, CACHE_TAGS.articles);

  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("collections")
    .select("id, slug, title, intro, published_at, cover_media_id")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function getCollectionBySlug(slug: string, page: number) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.collections, CACHE_TAGS.articles);

  const col = await getPublishedCollectionRecord(slug);
  if (!col) return null;

  const supabase = createPublicClient();
  const [articlePage, coverRes] = await Promise.all([
    getCollectionArticlePage(supabase, col.id, page),
    col.cover_media_id
      ? supabase
          .from("media")
          .select("storage_path, alt_text")
          .eq("id", col.cover_media_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (coverRes.error) throw coverRes.error;

  const { rows, offset, page: currentPage, totalCount, totalPages } = articlePage;

  return {
    collection: {
      id: col.id,
      slug: col.slug,
      title: col.title,
      intro: col.intro,
      publishedAt: col.published_at,
      itemCount: totalCount,
      coverImageUrl: coverRes.data
        ? getMediaPublicUrl(coverRes.data.storage_path)
        : null,
      coverAltText: coverRes.data?.alt_text || col.title,
    },
    articles: await hydratePublicArticles(rows),
    pagination: { page: currentPage, totalPages, offset },
  };
}

export async function getPublicAuthors(): Promise<PublicAuthorProfile[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.articles);

  const supabase = createPublicClient();
  const [authorsRes, linksRes, articlesRes] = await Promise.all([
    supabase
      .from("public_authors")
      .select("id, full_name, slug, bio, avatar_media_id")
      .order("full_name", { ascending: true }),
    supabase
      .from("article_authors")
      .select("user_id, article_id, articles!inner(status)")
      .eq("articles.status", "published"),
    supabase
      .from("articles")
      .select("id, created_by")
      .eq("status", "published"),
  ]);

  const rawAuthors = authorsRes.data ?? [];
  if (rawAuthors.length === 0) return [];

  const articleSetByAuthor = new Map<string, Set<string>>();
  for (const link of linksRes.data ?? []) {
    const set = articleSetByAuthor.get(link.user_id) ?? new Set<string>();
    set.add(link.article_id);
    articleSetByAuthor.set(link.user_id, set);
  }
  for (const art of articlesRes.data ?? []) {
    if (!art.created_by) continue;
    const set = articleSetByAuthor.get(art.created_by) ?? new Set<string>();
    set.add(art.id);
    articleSetByAuthor.set(art.created_by, set);
  }

  const avatarIds = Array.from(
    new Set(
      rawAuthors
        .map((a) => a.avatar_media_id)
        .filter((v): v is string => typeof v === "string")
    )
  );
  const avatarMap = new Map<string, { url: string; alt: string }>();
  if (avatarIds.length > 0) {
    const { data: mediaRows } = await supabase
      .from("media")
      .select("id, storage_path, alt_text")
      .in("id", avatarIds);
    for (const m of mediaRows ?? []) {
      avatarMap.set(m.id, {
        url: getMediaPublicUrl(m.storage_path),
        alt: m.alt_text,
      });
    }
  }

  return rawAuthors
    .filter((a): a is typeof a & { id: string } => Boolean(a.id))
    .map((a) => {
      const avatar = a.avatar_media_id
        ? avatarMap.get(a.avatar_media_id)
        : null;
      return {
        id: a.id,
        fullName: a.full_name?.trim() || "كاتب في روابط",
        slug: a.slug?.trim() || a.id,
        bio: a.bio?.trim() || "",
        avatarUrl: avatar?.url ?? null,
        avatarAlt: avatar?.alt || a.full_name || "صورة الكاتب",
        publishedCount: articleSetByAuthor.get(a.id)?.size ?? 0,
      };
    });
}

export async function getPublicAuthorBySlug(
  slug: string
): Promise<PublicAuthorProfile | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.articles);

  const authors = await getPublicAuthors();
  return authors.find((a) => a.slug === slug) ?? null;
}

/**
 * Uncached live Arabic search backed by Postgres `search_published_articles`
 * RPC (diacritic, hamza, alef-maqsura, taa-marbuta normalized + GIN pg_trgm).
 */
export async function searchPublicArticles({
  q,
  type,
  angleSlug,
  page = 1,
  limit = 12,
}: {
  q: string;
  type?: JournalisticSectionType;
  angleSlug?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedArticlesResult> {
  const safeLimit = Math.min(Math.max(limit, 1), 36);
  const safePage = Math.max(page, 1);
  const offset = (safePage - 1) * safeLimit;
  const cleanQuery = q.trim();

  if (!cleanQuery && !type && !angleSlug) {
    return getPublishedArticlesPage({ page: safePage, limit: safeLimit });
  }

  const supabase = createPublicClient();
  const { data: rpcRows, error } = await supabase.rpc(
    "search_published_articles",
    {
      search_query: cleanQuery,
      filter_type: (type ?? null) as unknown as EditorialArticleType,
      filter_axis_slug: null as unknown as string,
      page_limit: safeLimit,
      page_offset: offset,
      filter_angle_slug: (angleSlug ?? null) as unknown as string,
    }
  );

  if (error) throw error;
  if (!rpcRows || rpcRows.length === 0) {
    return { items: [], totalCount: 0, page: safePage, totalPages: 1 };
  }

  const totalCount = Number(rpcRows[0]?.total_count ?? 0);
  const totalPages = Math.max(1, Math.ceil(totalCount / safeLimit));
  // The RPC already returns the card fields in ranked order. Confirm visibility
  // and fetch creator fallbacks alongside the other card details.
  const items = await hydratePublicArticles(rpcRows, { verifyPublished: true });

  return {
    items,
    totalCount,
    page: Math.min(safePage, totalPages),
    totalPages,
  };
}
