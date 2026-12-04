import type { MetadataRoute } from "next";
import { getPublicSiteUrl } from "@/lib/env";
import { PUBLIC_SECTIONS } from "@/lib/format/arabic";
import { getAllPublishedArticleSlugsForSitemap } from "@/lib/public/article-queries";
import {
  getPublicAuthors,
  getPublicNavigationData,
  getPublishedCollections,
} from "@/lib/public/queries";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getPublicSiteUrl();
  if (!siteUrl) {
    return [];
  }

  const base = siteUrl.toString().replace(/\/+$/g, "");
  const [nav, articles, collections, authors] = await Promise.all([
    getPublicNavigationData(),
    getAllPublishedArticleSlugsForSitemap(),
    getPublishedCollections(),
    getPublicAuthors(),
  ]);

  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: "hourly", priority: 1.0 },
    { url: `${base}/archive`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    {
      url: `${base}/editorial-policy`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    { url: `${base}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
  ];

  // Fixed sections + active dynamic sections
  for (const sec of PUBLIC_SECTIONS) {
    const activeDynamic =
      (sec.type === "story" && nav.counts.story >= 1) ||
      (sec.type === "interview" && nav.counts.interview >= 1) ||
      (sec.type === "data_report" && nav.counts.data_report >= 1);

    if (sec.isFixed || activeDynamic) {
      entries.push({
        url: `${base}${sec.href}`,
        lastModified: now,
        changeFrequency: "daily",
        priority: 0.8,
      });
    }
  }

  if (nav.counts.collections >= 1) {
    entries.push({
      url: `${base}/collections`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  for (const article of articles) {
    entries.push({
      url: `${base}/articles/${encodeURIComponent(article.slug)}`,
      lastModified: new Date(article.updatedAt || article.publishedAt || now),
      changeFrequency: "weekly",
      priority: 0.9,
    });
  }

  for (const col of collections) {
    entries.push({
      url: `${base}/collections/${encodeURIComponent(col.slug)}`,
      lastModified: col.publishedAt ? new Date(col.publishedAt) : now,
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  for (const author of authors) {
    if (author.publishedCount > 0) {
      entries.push({
        url: `${base}/authors/${encodeURIComponent(author.slug)}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.6,
      });
    }
  }

  return entries;
}
