import { Suspense } from "react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ArticleEditorWorkspace } from "@/components/studio/editor/ArticleEditorWorkspace";
import { canEditArticle } from "@/lib/auth/rbac";
import { requireEditorialUser } from "@/lib/auth/session";
import {
  loadEditableArticle,
  loadStudioTaxonomy,
} from "@/lib/editorial/article-queries";
import { getPublicSiteUrl } from "@/lib/env";

interface EditArticlePageProps {
  params: Promise<{ id: string }>;
}

async function EditArticleLoader({ params }: EditArticlePageProps) {
  const { id } = await params;
  const parsedId = z.uuid().safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  const auth = await requireEditorialUser(`/studio/articles/${id}`);
  if (auth.status !== "active") {
    return null;
  }

  const [loaded, taxonomy] = await Promise.all([
    loadEditableArticle(id, auth.profile),
    loadStudioTaxonomy(),
  ]);

  if (!loaded) {
    notFound();
  }

  const isAuthorOrCreator =
    loaded.article.created_by === auth.profile.id || loaded.isCoAuthor;

  const editable = canEditArticle(
    auth.profile,
    loaded.article.created_by,
    loaded.article.status,
    loaded.isCoAuthor
  );

  const siteUrl = getPublicSiteUrl();
  const primaryAuthorName =
    loaded.article.authors[0]?.full_name || auth.profile.full_name;

  return (
    <ArticleEditorWorkspace
      mode="edit"
      initialArticle={loaded.article}
      editable={editable}
      isAuthorOrCreator={isAuthorOrCreator}
      profile={auth.profile}
      angles={taxonomy.angles}
      teamMembers={taxonomy.teamMembers}
      authorName={primaryAuthorName}
      siteHostLabel={siteUrl ? siteUrl.host : "rawabet"}
    />
  );
}

export default function EditArticlePage({ params }: EditArticlePageProps) {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
          جاري تحميل المادة…
        </div>
      }
    >
      <EditArticleLoader params={params} />
    </Suspense>
  );
}
