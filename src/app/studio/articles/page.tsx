import { Suspense } from "react";
import {
  ArticlesListClient,
  type ArticleListRow,
} from "@/components/studio/articles/ArticlesListClient";
import type {
  EditorialArticleStatus,
  EditorialArticleType,
} from "@/components/ui/Badge";
import {
  canArchiveOrUnpublish,
  canCreateArticle,
  canDeleteArticle,
} from "@/lib/auth/rbac";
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
    angle?: string;
    demo?: string;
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
  const angleParam =
    typeof rawParams.angle === "string" ? rawParams.angle.trim() : "";
  const demoOnly = rawParams.demo === "1";

  const statusFilter = VALID_STATUSES.has(
    statusParam as EditorialArticleStatus
  )
    ? (statusParam as EditorialArticleStatus)
    : "";
  const typeFilter = VALID_TYPES.has(typeParam as EditorialArticleType)
    ? (typeParam as EditorialArticleType)
    : "";

  const supabase = await createClient();

  const [{ data: anglesList }, demoCountRes] = await Promise.all([
    supabase
      .from("angles")
      .select("id, name, slug, sort_order")
      .order("sort_order", { ascending: true }),
    supabase
      .from("articles")
      .select("id", { count: "exact", head: true })
      .eq("is_demo", true),
  ]);

  const angles = anglesList ?? [];
  const selectedAngle = angles.find((item) => item.slug === angleParam);

  let allowedIdsByAngle: string[] | null = null;
  if (angleParam && selectedAngle) {
    const { data: angleLinks } = await supabase
      .from("article_angles")
      .select("article_id")
      .eq("angle_id", selectedAngle.id);
    allowedIdsByAngle = (angleLinks ?? []).map((link) => link.article_id);
  } else if (angleParam && !selectedAngle) {
    allowedIdsByAngle = [];
  }

  let rows: ArticleListRow[] = [];

  if (allowedIdsByAngle === null || allowedIdsByAngle.length > 0) {
    let query = supabase
      .from("articles")
      .select(
        "id, title, slug, type, status, updated_at, published_at, scheduled_at, reading_time_min, created_by, is_demo"
      )
      .order("updated_at", { ascending: false })
      .limit(100);

    if (statusFilter) {
      query = query.eq("status", statusFilter);
    }
    if (typeFilter) {
      query = query.eq("type", typeFilter);
    }
    if (demoOnly) {
      query = query.eq("is_demo", true);
    }
    if (q) {
      const sanitized = q.replace(/[,%()]/g, " ").trim();
      if (sanitized) {
        query = query.or(
          `title.ilike.%${sanitized}%,slug.ilike.%${sanitized}%`
        );
      }
    }
    if (allowedIdsByAngle !== null) {
      query = query.in("id", allowedIdsByAngle);
    }

    const { data: articlesData } = await query;
    const rawArticles = articlesData ?? [];

    if (rawArticles.length > 0) {
      const articleIds = rawArticles.map((a) => a.id);
      const creatorIds = Array.from(
        new Set(rawArticles.map((a) => a.created_by))
      );

      const [creatorsRes, articleAnglesRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", creatorIds),
        supabase
          .from("article_angles")
          .select("article_id, angle_id")
          .in("article_id", articleIds),
      ]);

      const creatorMap = new Map(
        (creatorsRes.data ?? []).map((p) => [p.id, p.full_name])
      );
      const angleNameMap = new Map(angles.map((ang) => [ang.id, ang.name]));
      const articleAnglesMap = new Map<string, string[]>();

      for (const link of articleAnglesRes.data ?? []) {
        const angName = angleNameMap.get(link.angle_id);
        if (!angName) continue;
        const list = articleAnglesMap.get(link.article_id) ?? [];
        list.push(angName);
        articleAnglesMap.set(link.article_id, list);
      }

      rows = rawArticles.map((article) => ({
        ...article,
        is_demo: Boolean(article.is_demo),
        canDelete: canDeleteArticle(
          auth.profile,
          article.created_by,
          article.status
        ),
        creatorName: creatorMap.get(article.created_by) ?? "كاتب في روابط",
        angleNames: articleAnglesMap.get(article.id) ?? [],
      }));
    }
  }

  return (
    <ArticlesListClient
      rows={rows}
      angles={angles}
      canCreate={canCreateArticle(auth.profile)}
      canBulkArchive={canArchiveOrUnpublish(auth.profile)}
      hasDemoArticles={(demoCountRes.count ?? 0) > 0}
      initialFilters={{
        q,
        status: statusFilter,
        type: typeFilter,
        angle: selectedAngle ? selectedAngle.slug : angleParam,
        demoOnly,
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
