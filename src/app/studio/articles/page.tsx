import { Suspense } from "react";
import {
  ArticlesListClient,
  type ArticleListRow,
} from "@/components/studio/articles/ArticlesListClient";
import type {
  EditorialArticleStatus,
  EditorialArticleType,
} from "@/components/ui/Badge";
import { canCreateArticle } from "@/lib/auth/rbac";
import { requireEditorialUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const VALID_STATUSES = new Set<EditorialArticleStatus>([
  "pitch",
  "draft",
  "in_review",
  "changes_requested",
  "ready",
  "scheduled",
  "published",
  "archived",
]);

const VALID_TYPES = new Set<EditorialArticleType>([
  "news",
  "article",
  "investigation",
  "interview",
  "story",
  "data_report",
]);

interface StudioArticlesPageProps {
  searchParams: Promise<{
    q?: string;
    status?: string;
    type?: string;
    axis?: string;
  }>;
}

async function ArticlesListLoader({ searchParams }: StudioArticlesPageProps) {
  const auth = await requireEditorialUser("/studio/articles");
  if (auth.status !== "active") {
    return null;
  }

  const rawParams = await searchParams;
  const q = typeof rawParams.q === "string" ? rawParams.q.trim() : "";
  const statusParam =
    typeof rawParams.status === "string" ? rawParams.status.trim() : "";
  const typeParam =
    typeof rawParams.type === "string" ? rawParams.type.trim() : "";
  const axisParam =
    typeof rawParams.axis === "string" ? rawParams.axis.trim() : "";

  const statusFilter = VALID_STATUSES.has(
    statusParam as EditorialArticleStatus
  )
    ? (statusParam as EditorialArticleStatus)
    : "";
  const typeFilter = VALID_TYPES.has(typeParam as EditorialArticleType)
    ? (typeParam as EditorialArticleType)
    : "";

  const supabase = await createClient();

  const { data: axesList } = await supabase
    .from("axes")
    .select("id, name, slug, sort_order")
    .order("sort_order", { ascending: true });

  const axes = axesList ?? [];
  const selectedAxis = axes.find((item) => item.slug === axisParam);

  let allowedIdsByAxis: string[] | null = null;
  if (axisParam && selectedAxis) {
    const { data: axisLinks } = await supabase
      .from("article_axes")
      .select("article_id")
      .eq("axis_id", selectedAxis.id);
    allowedIdsByAxis = (axisLinks ?? []).map((link) => link.article_id);
  } else if (axisParam && !selectedAxis) {
    allowedIdsByAxis = [];
  }

  let rows: ArticleListRow[] = [];

  if (allowedIdsByAxis === null || allowedIdsByAxis.length > 0) {
    let query = supabase
      .from("articles")
      .select(
        "id, title, slug, type, status, updated_at, published_at, scheduled_at, reading_time_min, created_by"
      )
      .order("updated_at", { ascending: false })
      .limit(100);

    if (statusFilter) {
      query = query.eq("status", statusFilter);
    }
    if (typeFilter) {
      query = query.eq("type", typeFilter);
    }
    if (q) {
      const sanitized = q.replace(/[,%()]/g, " ").trim();
      if (sanitized) {
        query = query.or(
          `title.ilike.%${sanitized}%,slug.ilike.%${sanitized}%`
        );
      }
    }
    if (allowedIdsByAxis !== null) {
      query = query.in("id", allowedIdsByAxis);
    }

    const { data: articlesData } = await query;
    const rawArticles = articlesData ?? [];

    if (rawArticles.length > 0) {
      const articleIds = rawArticles.map((a) => a.id);
      const creatorIds = Array.from(
        new Set(rawArticles.map((a) => a.created_by))
      );

      const [creatorsRes, articleAxesRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", creatorIds),
        supabase
          .from("article_axes")
          .select("article_id, axis_id")
          .in("article_id", articleIds),
      ]);

      const creatorMap = new Map(
        (creatorsRes.data ?? []).map((p) => [p.id, p.full_name])
      );
      const axisNameMap = new Map(axes.map((ax) => [ax.id, ax.name]));
      const articleAxesMap = new Map<string, string[]>();

      for (const link of articleAxesRes.data ?? []) {
        const axName = axisNameMap.get(link.axis_id);
        if (!axName) continue;
        const list = articleAxesMap.get(link.article_id) ?? [];
        list.push(axName);
        articleAxesMap.set(link.article_id, list);
      }

      rows = rawArticles.map((article) => ({
        ...article,
        creatorName: creatorMap.get(article.created_by) ?? "كاتب في روابط",
        axesNames: articleAxesMap.get(article.id) ?? [],
      }));
    }
  }

  return (
    <ArticlesListClient
      rows={rows}
      axes={axes}
      canCreate={canCreateArticle(auth.profile)}
      initialFilters={{
        q,
        status: statusFilter,
        type: typeFilter,
        axis: selectedAxis ? selectedAxis.slug : axisParam,
      }}
    />
  );
}

export default function StudioArticlesPage({
  searchParams,
}: StudioArticlesPageProps) {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
          جاري تحميل جدول المواد…
        </div>
      }
    >
      <ArticlesListLoader searchParams={searchParams} />
    </Suspense>
  );
}
