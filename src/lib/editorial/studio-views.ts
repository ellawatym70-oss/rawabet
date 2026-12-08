import { canAccessArticleTrash, canCreateArticle, canManageUsers, canUploadMedia, canViewAnalytics, type EditorialProfile } from "@/lib/auth/rbac";
import { loadOverview, loadOverviewActivity, loadOverviewCounters, loadOverviewQueues } from "./views/overview";
import { loadAnalytics } from "./views/analytics";
import { loadArticleList } from "./views/article-list";
import { loadNewArticle } from "./views/article-new";
import { loadEditArticle } from "./views/article-edit";
import { loadArticleTrash } from "./views/article-trash";
import { loadMedia } from "./views/media";
import { loadSettings } from "./views/settings";
import { loadTaxonomy } from "./views/taxonomy";
import { loadTeam } from "./views/team";
import { loadTeamRequests } from "./views/team-requests";

const managesEditorial = (profile: EditorialProfile) =>
  profile.role === "admin" || profile.role === "editor_in_chief";

export const studioViews = {
  overview: { load: loadOverview },
  "overview-counters": { load: loadOverviewCounters },
  "overview-queues": { load: loadOverviewQueues },
  "overview-activity": { load: loadOverviewActivity },
  analytics: { load: loadAnalytics, allows: canViewAnalytics },
  "article-list": { load: loadArticleList },
  "article-new": { load: loadNewArticle, allows: canCreateArticle },
  "article-edit": { load: loadEditArticle },
  "article-trash": { load: loadArticleTrash, allows: canAccessArticleTrash },
  media: { load: loadMedia, allows: canUploadMedia },
  settings: { load: loadSettings, allows: managesEditorial },
  taxonomy: { load: loadTaxonomy, allows: managesEditorial },
  team: { load: loadTeam, allows: managesEditorial },
  "team-requests": { load: loadTeamRequests, allows: canManageUsers },
} satisfies Record<string, {
  load: (profile: EditorialProfile, params: URLSearchParams) => Promise<unknown>;
  allows?: (profile: EditorialProfile) => boolean;
}>;

export type StudioViewName = keyof typeof studioViews;
export type StudioViewData<View extends StudioViewName> =
  NonNullable<Awaited<ReturnType<(typeof studioViews)[View]["load"]>>>;
