import type { EditorialArticleType } from "@/components/ui/Badge";
import type { TipTapNodeLike } from "@/lib/editorial/helpers";

export const ARTICLE_COVER_SIZES = "(width < 48rem) min(680px, calc(100vw - 2rem)), 680px";

export function canOptimizeArticleCover(url: string): boolean {
  return url.startsWith("/") || url.includes(".supabase.co/");
}

/**
 * Safely decodes a URL slug segment without throwing on malformed percent sequences.
 */
export function safeDecodeSlug(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/**
 * Normalizes a raw or already percent-encoded slug and encodes it once for URL paths.
 */
export function encodeSlugPathSegment(raw: string): string {
  return encodeURIComponent(safeDecodeSlug(raw));
}

export interface ChapterOutlineItem {
  id: string;
  index: number;
  label: string;
  title: string;
}

export interface ArticleJsonLdInput {
  type: EditorialArticleType;
  slug: string;
  title: string;
  subtitle?: string;
  excerpt?: string;
  publishedAt: string | null;
  updatedAt?: string | null;
  coverImageUrl?: string | null;
  sectionLabel: string;
  authors: Array<{ fullName: string; slug: string }>;
}

export interface RssFeedItemInput {
  title: string;
  slug: string;
  description: string;
  publishedAt: string | null;
  sectionLabel?: string;
}

function collectChapterBreaks(
  node: TipTapNodeLike | null | undefined,
  chapters: ChapterOutlineItem[]
): void {
  if (!node || typeof node !== "object") return;

  if (node.type === "chapterBreak") {
    const attrs = node.attrs ?? {};
    const label = typeof attrs.label === "string" ? attrs.label.trim() : "";
    const title = typeof attrs.title === "string" ? attrs.title.trim() : "";
    if (title || label) {
      const index = chapters.length + 1;
      chapters.push({
        id: `chapter-${index}`,
        index,
        label,
        title: title || label,
      });
    }
    return;
  }

  if (Array.isArray(node.content)) {
    for (const child of node.content) {
      collectChapterBreaks(child, chapters);
    }
  }
}

/**
 * Walks TipTap JSON and returns deterministic anchor IDs (`chapter-1`, `chapter-2`, ...)
 * matching the heading IDs rendered by PublicArticleBody.
 */
export function extractChapterOutline(
  contentJson: unknown
): ChapterOutlineItem[] {
  if (!contentJson || typeof contentJson !== "object") return [];
  const chapters: ChapterOutlineItem[] = [];
  collectChapterBreaks(contentJson as TipTapNodeLike, chapters);
  return chapters;
}

/**
 * Allows strictly http: and https: URLs for external editorial links and datasets.
 */
export function sanitizeExternalHref(
  rawUrl: string | null | undefined
): string | null {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function normalizeBaseSiteUrl(siteUrl?: string): string {
  if (typeof siteUrl !== "string") return "";
  return siteUrl.trim().replace(/\/+$/g, "");
}

/**
 * Builds Schema.org NewsArticle / Article JSON-LD metadata in Arabic.
 */
export function buildArticleJsonLd(
  article: ArticleJsonLdInput,
  siteUrl?: string
): Record<string, unknown> {
  const base = normalizeBaseSiteUrl(siteUrl);
  const articlePath = `/articles/${encodeURIComponent(article.slug)}`;
  const canonicalUrl = base ? `${base}${articlePath}` : articlePath;
  const description =
    article.excerpt?.trim() || article.subtitle?.trim() || article.title;

  const payload: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": article.type === "article" ? "Article" : "NewsArticle",
    inLanguage: "ar",
    headline: article.title,
    description,
    mainEntityOfPage: canonicalUrl,
    url: canonicalUrl,
    articleSection: article.sectionLabel,
    publisher: {
      "@type": "NewsMediaOrganization",
      name: "روابط",
      ...(base ? { url: base } : {}),
    },
    author:
      article.authors.length > 0
        ? article.authors.map((a) => ({
            "@type": "Person",
            name: a.fullName,
            ...(base ? { url: `${base}/authors/${encodeURIComponent(a.slug)}` } : {}),
          }))
        : [{ "@type": "Organization", name: "هيئة تحرير روابط" }],
  };

  if (article.publishedAt) {
    payload.datePublished = article.publishedAt;
  }
  if (article.updatedAt || article.publishedAt) {
    payload.dateModified = article.updatedAt || article.publishedAt;
  }
  if (article.coverImageUrl) {
    payload.image = [article.coverImageUrl];
  }

  return payload;
}

/**
 * Serializes JSON-LD safely for inline <script type="application/ld+json"> tags,
 * escaping `<`, `>`, `&`, and line/paragraph separators to prevent HTML script breakout.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/**
 * Escapes XML special entities and removes invalid XML 1.0 control characters.
 */
export function escapeXml(input: string): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Generates an Arabic RSS 2.0 XML feed cleanly without hardcoded domains or emails.
 */
export function buildRssXml({
  siteName,
  siteDescription,
  siteUrl,
  items,
}: {
  siteName: string;
  siteDescription: string;
  siteUrl: string;
  items: RssFeedItemInput[];
}): string {
  const base = normalizeBaseSiteUrl(siteUrl);
  const feedUrl = base ? `${base}/rss.xml` : "/rss.xml";
  const homeUrl = base || "/";

  const itemXml = items
    .map((item) => {
      const link = base
        ? `${base}/articles/${encodeURIComponent(item.slug)}`
        : `/articles/${encodeURIComponent(item.slug)}`;
      const parsedDate = item.publishedAt ? new Date(item.publishedAt) : null;
      const pubDateTag =
        parsedDate && !Number.isNaN(parsedDate.getTime())
          ? `\n      <pubDate>${parsedDate.toUTCString()}</pubDate>`
          : "";
      const categoryTag = item.sectionLabel
        ? `\n      <category>${escapeXml(item.sectionLabel)}</category>`
        : "";

      return `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <description>${escapeXml(item.description)}</description>${pubDateTag}${categoryTag}
    </item>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(siteName)}</title>
    <link>${escapeXml(homeUrl)}</link>
    <description>${escapeXml(siteDescription)}</description>
    <language>ar</language>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
${itemXml}
  </channel>
</rss>`;
}
