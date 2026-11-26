import { Suspense } from "react";
import { ArticleEditorWorkspace } from "@/components/studio/editor/ArticleEditorWorkspace";
import { SectionPickerStep } from "@/components/studio/editor/SectionPickerStep";
import type { EditorialArticleType } from "@/components/ui/Badge";
import { StateNotice } from "@/components/ui/StateNotice";
import { canCreateArticle } from "@/lib/auth/rbac";
import { requireEditorialUser } from "@/lib/auth/session";
import { loadStudioTaxonomy } from "@/lib/editorial/article-queries";
import type { EditableArticlePayload } from "@/lib/editorial/types";
import { getPublicSiteUrl } from "@/lib/env";

const VALID_TYPES = new Set<EditorialArticleType>([
  "news",
  "article",
  "investigation",
  "interview",
  "story",
  "data_report",
]);

interface NewArticlePageProps {
  searchParams: Promise<{ type?: string }>;
}

async function NewArticleLoader({ searchParams }: NewArticlePageProps) {
  const auth = await requireEditorialUser("/studio/articles/new");
  if (auth.status !== "active") {
    return null;
  }

  if (!canCreateArticle(auth.profile)) {
    return (
      <StateNotice
        variant="error"
        title="لا توجد صلاحية كافية"
        description="إنشاء المواد الجديدة غير متاح لدورك الحالي في غرفة التحرير."
        actionLabel="العودة إلى المواد"
        actionHref="/studio/articles"
      />
    );
  }

  const rawParams = await searchParams;
  const rawType = typeof rawParams.type === "string" ? rawParams.type.trim() : "";

  if (!VALID_TYPES.has(rawType as EditorialArticleType)) {
    return <SectionPickerStep />;
  }

  const chosenType = rawType as EditorialArticleType;
  const taxonomy = await loadStudioTaxonomy();
  const siteUrl = getPublicSiteUrl();

  const blankArticle: EditableArticlePayload = {
    id: "",
    type: chosenType,
    status: "draft",
    kicker: "",
    title: "",
    subtitle: "",
    excerpt: "",
    slug: "",
    content_json: { type: "doc", content: [{ type: "paragraph" }] },
    cover_media_id: null,
    reading_time_min: 1,
    type_data: {},
    seo_meta: {},
    version: 1,
    created_by: auth.profile.id,
    updated_at: "",
    published_at: null,
    scheduled_at: null,
    facts_reviewed: false,
    facts_reviewed_at: null,
    facts_reviewed_by: null,
    is_demo: false,
    hasAuthor: true,
    authors: [
      {
        user_id: auth.profile.id,
        full_name: auth.profile.full_name,
        author_role: "primary",
        sort_order: 0,
      },
    ],
    axisIds: [],
    angleIds: [],
    tags: [],
    sources: [],
    coverMedia: null,
    reviewNotes: [],
    revisions: [],
  };

  return (
    <ArticleEditorWorkspace
      mode="create"
      initialArticle={blankArticle}
      editable
      isAuthorOrCreator
      profile={auth.profile}
      angles={taxonomy.angles}
      teamMembers={taxonomy.teamMembers}
      authorName={auth.profile.full_name}
      siteHostLabel={siteUrl ? siteUrl.host : "rawabet"}
    />
  );
}

export default function NewArticlePage({ searchParams }: NewArticlePageProps) {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
          جاري تجهيز المحرر…
        </div>
      }
    >
      <NewArticleLoader searchParams={searchParams} />
    </Suspense>
  );
}
