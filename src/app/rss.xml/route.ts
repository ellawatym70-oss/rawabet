import { connection } from "next/server";
import { getPublicSiteUrl } from "@/lib/env";
import { getSectionByType } from "@/lib/format/arabic";
import { buildRssXml } from "@/lib/public/article-helpers";
import { getLatestPublishedArticlesForRss } from "@/lib/public/article-queries";
import { getPublicSiteSettings } from "@/lib/public/queries";

export async function GET() {
  await connection();

  const [articles, settings] = await Promise.all([
    getLatestPublishedArticlesForRss(20),
    getPublicSiteSettings(),
  ]);

  const baseUrl = getPublicSiteUrl()?.toString().replace(/\/+$/g, "") ?? "";

  const xml = buildRssXml({
    siteName: `${settings.siteNameAr} — ${settings.taglineAr}`,
    siteDescription:
      "منصة صحفية عربية هادئة وموثقة حول إدمان الشاشات واقتصاد الانتباه وآثارهما على الروابط الإنسانية.",
    siteUrl: baseUrl,
    items: articles.map((item) => ({
      title: item.title,
      slug: item.slug,
      description: item.excerpt || item.subtitle || item.title,
      publishedAt: item.publishedAt,
      sectionLabel: getSectionByType(item.type).label,
    })),
  });

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
