import { PUBLIC_SECTIONS } from "../format/arabic.ts";
import type { PaginatedArticlesResult, PublicSiteSettings, PublicTopicItem } from "./queries";

export const SEARCH_QUERY_MAX_LENGTH = 160;
export const SEARCH_TOPIC_MAX_LENGTH = 120;

export interface SearchResponse {
  results: PaginatedArticlesResult;
  topics: PublicTopicItem[];
  numeralStyle: PublicSiteSettings["numeralStyle"]["article"];
}

export function parseSearchParams(params: URLSearchParams) {
  const type = params.get("type")?.trim();
  const rawPage = params.get("page") ?? "";
  const page = /^\d+$/.test(rawPage) ? Number(rawPage) : 1;

  return {
    q: params.get("q")?.trim() ?? "",
    type: PUBLIC_SECTIONS.find((section) => section.type === type)?.type,
    angleSlug: params.get("angle")?.trim() || undefined,
    page: Number.isSafeInteger(page) && page > 0 && page <= 100_000 ? page : 1,
  };
}
