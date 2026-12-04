import { revalidatePath, updateTag } from "next/cache";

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
 * Immediately expires Next.js 16 `'use cache'` entries via `updateTag`
 * for read-your-own-writes editorial publishing consistency.
 * Strictly called from Server Actions.
 */
export function revalidateEditorialContent(
  scope: EditorialRevalidationScope
): void {
  if (scope.affectsFrontpage) {
    updateTag(CACHE_TAGS.frontpage);
    revalidatePath("/");
  }

  if (scope.affectsArticlesList) {
    updateTag(CACHE_TAGS.articles);
    revalidatePath("/", "layout");
    revalidatePath("/sections/[section]", "page");
    revalidatePath("/articles/[slug]", "page");
    revalidatePath("/collections");
    revalidatePath("/collections/[slug]", "page");
    revalidatePath("/topics/[slug]", "page");
    revalidatePath("/authors");
    revalidatePath("/authors/[slug]", "page");
    revalidatePath("/archive");
    revalidatePath("/sitemap.xml");
    revalidatePath("/rss.xml");
  }

  if (scope.slug) {
    updateTag(CACHE_TAGS.article(scope.slug));
    updateTag(CACHE_TAGS.articles);
    revalidatePath(`/articles/${encodeURIComponent(scope.slug)}`);
  }

  if (scope.oldSlug && scope.oldSlug !== scope.slug) {
    updateTag(CACHE_TAGS.article(scope.oldSlug));
    revalidatePath(`/articles/${encodeURIComponent(scope.oldSlug)}`);
  }

  if (scope.axisSlugs && scope.axisSlugs.length > 0) {
    for (const axisSlug of scope.axisSlugs) {
      if (axisSlug.trim()) {
        updateTag(CACHE_TAGS.section(axisSlug.trim()));
      }
    }
  }

  if (scope.affectsTaxonomy) {
    updateTag(CACHE_TAGS.taxonomy);
    revalidatePath("/topics/[slug]", "page");
    revalidatePath("/sections/[section]", "page");
  }

  if (scope.affectsCollections) {
    updateTag(CACHE_TAGS.collections);
    revalidatePath("/", "layout");
    revalidatePath("/collections");
    revalidatePath("/collections/[slug]", "page");
  }

  if (scope.affectsSettings) {
    updateTag(CACHE_TAGS.settings);
    revalidatePath("/", "layout");
  }
}
