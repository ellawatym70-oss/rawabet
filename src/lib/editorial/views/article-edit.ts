import { z } from "zod";
import type { ArticleEditorWorkspace } from "@/components/studio/editor/ArticleEditorWorkspace";
import { canEditArticle } from "@/lib/auth/rbac";
import {
  loadEditableArticle,
  loadStudioTaxonomy,
} from "@/lib/editorial/article-queries";
import { getPublicSiteUrl } from "@/lib/env";
import type { EditorialProfile } from "@/lib/auth/rbac";
import type { ComponentProps } from "react";

export async function loadEditArticle(profile: EditorialProfile, params: URLSearchParams) {
  const id = params.get("id") ?? "";
  if (!z.uuid().safeParse(id).success) return null;

  const [loaded, taxonomy] = await Promise.all([
    loadEditableArticle(id, profile),
    loadStudioTaxonomy(),
  ]);

  if (!loaded) {
    return null;
  }

  const isAuthorOrCreator =
    loaded.article.created_by === profile.id || loaded.isCoAuthor;

  const lockedEdition = ["published", "scheduled"].includes(loaded.article.status);
  const editable = !lockedEdition && canEditArticle(
    profile,
    loaded.article.created_by,
    loaded.article.status,
    loaded.isCoAuthor
  );

  const siteUrl = getPublicSiteUrl();
  const primaryAuthorName =
    loaded.article.authors[0]?.full_name || profile.full_name;


  return {
    mode: "edit", initialArticle: loaded.article,
    editable, isAuthorOrCreator, profile: profile,
    angles: taxonomy.angles, teamMembers: taxonomy.teamMembers,
    authorName: primaryAuthorName, siteHostLabel: siteUrl?.host ?? "rawabet",
  } satisfies ComponentProps<typeof ArticleEditorWorkspace>;
}
