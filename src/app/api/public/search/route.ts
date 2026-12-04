import { connection, NextResponse } from "next/server";
import { getPublicSiteSettings, getPublicTopics, searchPublicArticles } from "@/lib/public/queries";
import { checkRequestBudget } from "@/lib/security/request-budget";
import {
  parseSearchParams,
  SEARCH_QUERY_MAX_LENGTH,
  SEARCH_TOPIC_MAX_LENGTH,
  type SearchResponse,
} from "@/lib/public/search-params";

export async function GET(request: Request) {
  await connection();
  const filters = parseSearchParams(new URL(request.url).searchParams);
  if (
    filters.q.length > SEARCH_QUERY_MAX_LENGTH ||
    (filters.angleSlug?.length ?? 0) > SEARCH_TOPIC_MAX_LENGTH
  ) {
    return NextResponse.json(
      { error: "اختصر عبارة البحث أو اختر موضوعًا من القائمة." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const budget = await checkRequestBudget("search", request.headers);
  if (budget.status === "limited") {
    return NextResponse.json(
      { error: "وصلت للحد المؤقت للبحث. حاول مجددًا بعد قليل." },
      { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(budget.retryAfter) } },
    );
  }
  if (budget.status === "unavailable") {
    return NextResponse.json(
      { error: "البحث غير متاح مؤقتًا. حاول مجددًا بعد قليل." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const [results, topics, settings] = await Promise.all([
      searchPublicArticles({ ...filters, limit: 12 }),
      getPublicTopics(),
      getPublicSiteSettings(),
    ]);
    return NextResponse.json(
      { results, topics, numeralStyle: settings.numeralStyle.article } satisfies SearchResponse,
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Public search failed", error);
    return NextResponse.json(
      { error: "تعذّر تحميل نتائج البحث." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
