import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../types/database.ts";

export const ARTICLE_PUBLIC_COLUMNS =
  "id, slug, type, kicker, title, subtitle, excerpt, cover_media_id, published_at, reading_time_min, created_by";

const COLLECTION_PAGE_SIZE = 12;

export async function getCollectionArticlePage(
  supabase: SupabaseClient<Database>,
  collectionId: string,
  requestedPage: number,
) {
  const { count, error: countError } = await supabase
    .from("collection_items")
    .select("articles!inner(id)", { count: "exact", head: true })
    .eq("collection_id", collectionId)
    .eq("articles.status", "published");
  if (countError) throw countError;

  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / COLLECTION_PAGE_SIZE));
  const page = Math.min(Math.max(1, requestedPage), totalPages);
  const offset = (page - 1) * COLLECTION_PAGE_SIZE;
  if (totalCount === 0) return { rows: [], page, offset, totalCount, totalPages };

  const { data, error } = await supabase
    .from("collection_items")
    .select(`articles!inner(${ARTICLE_PUBLIC_COLUMNS})`)
    .eq("collection_id", collectionId)
    .eq("articles.status", "published")
    .order("sort_order")
    .order("article_id")
    .range(offset, offset + COLLECTION_PAGE_SIZE - 1);
  if (error) throw error;

  return { rows: data.map((item) => item.articles), page, offset, totalCount, totalPages };
}
