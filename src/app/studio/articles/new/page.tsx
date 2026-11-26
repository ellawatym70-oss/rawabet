import { Suspense } from "react";
import { ArticleEditorWorkspace } from "@/components/studio/editor/ArticleEditorWorkspace";
import { StateNotice } from "@/components/ui/StateNotice";
import { canCreateArticle } from "@/lib/auth/rbac";
import { requireEditorialUser } from "@/lib/auth/session";
import { loadStudioTaxonomy } from "@/lib/editorial/article-queries";
import type { EditableArticlePayload } from "@/lib/editorial/types";
import { getPublicSiteUrl } from "@/lib/env";

async function NewArticleLoader() {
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

  const taxonomy = await loadStudioTaxonomy();
  const siteUrl = getPublicSiteUrl();

  const blankArticle: EditableArticlePayload = {
    id: "",
    type: "article",
    status: "draft",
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
    hasAuthor: true,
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
      axes={taxonomy.axes}
      angles={taxonomy.angles}
      authorName={auth.profile.full_name}
      siteHostLabel={siteUrl ? siteUrl.host : "rawabet"}
    />
  );
}

export default function NewArticlePage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
          جاري تجهيز المحرر…
        </div>
      }
    >
      <NewArticleLoader />
    </Suspense>
  );
}
