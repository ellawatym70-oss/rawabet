import type { ArticleEditorWorkspace } from "@/components/studio/editor/ArticleEditorWorkspace";
import type { EditorialArticleType } from "@/components/ui/Badge";
import { loadStudioTaxonomy } from "@/lib/editorial/article-queries";
import type { EditableArticlePayload } from "@/lib/editorial/types";
import { getPublicSiteUrl } from "@/lib/env";
import type { EditorialProfile } from "@/lib/auth/rbac";
import type { ComponentProps } from "react";

const VALID_TYPES = new Set<EditorialArticleType>([
  "news",
  "article",
  "investigation",
  "interview",
  "story",
  "data_report",
]);


export async function loadNewArticle(profile: EditorialProfile, params: URLSearchParams) {
  const rawParams = Object.fromEntries(params);
  const rawType = typeof rawParams.type === "string" ? rawParams.type.trim() : "";

  if (!VALID_TYPES.has(rawType as EditorialArticleType)) {
    return { editor: null };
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
    created_by: profile.id,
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
        user_id: profile.id,
        full_name: profile.full_name,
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


  return { editor: {
    mode: "create", initialArticle: blankArticle,
    editable: true, isAuthorOrCreator: true, profile: profile,
    angles: taxonomy.angles, teamMembers: taxonomy.teamMembers,
    authorName: profile.full_name, siteHostLabel: siteUrl?.host ?? "rawabet",
  } satisfies ComponentProps<typeof ArticleEditorWorkspace> };
}
