import { revalidatePath, revalidateTag } from "next/cache";

export const CACHE_TAGS = {
  frontpage: "frontpage",
  articles: "articles",
  article: (slug: string) => `article:${slug}`.slice(0, 256),
  section: (slug: string) => `section:${slug}`.slice(0, 256),
  taxonomy: "taxonomy",
  collections: "collections",
  settings: "settings",
} as const;

export interface EditorialRevalidationScope {
  slug?: string | null;
  oldSlug?: string | null;
  axisSlugs?: readonly string[];
  affectsFrontpage?: boolean;
  affectsArticlesList?: boolean;
  affectsTaxonomy?: boolean;
  affectsCollections?: boolean;
  affectsSettings?: boolean;
}

/**
 * Invalidates Next.js 16 On-Demand ISR cache tags using the required "max" profile.
 * Strictly server-only (called from Server Actions / Route Handlers).
 */
export function revalidateEditorialContent(
  scope: EditorialRevalidationScope
): void {
  if (scope.affectsFrontpage) {
    revalidateTag(CACHE_TAGS.frontpage, "max");
    revalidatePath("/");
  }

  if (scope.affectsArticlesList) {
    revalidateTag(CACHE_TAGS.articles, "max");
  }

  if (scope.slug) {
    revalidateTag(CACHE_TAGS.article(scope.slug), "max");
    revalidateTag(CACHE_TAGS.articles, "max");
  }

  if (scope.oldSlug && scope.oldSlug !== scope.slug) {
    revalidateTag(CACHE_TAGS.article(scope.oldSlug), "max");
  }

  if (scope.axisSlugs && scope.axisSlugs.length > 0) {
    for (const axisSlug of scope.axisSlugs) {
      if (axisSlug.trim()) {
        revalidateTag(CACHE_TAGS.section(axisSlug.trim()), "max");
      }
    }
  }

  if (scope.affectsTaxonomy) {
    revalidateTag(CACHE_TAGS.taxonomy, "max");
  }

  if (scope.affectsCollections) {
    revalidateTag(CACHE_TAGS.collections, "max");
  }

  if (scope.affectsSettings) {
    revalidateTag(CACHE_TAGS.settings, "max");
    revalidatePath("/", "layout");
  }
}
