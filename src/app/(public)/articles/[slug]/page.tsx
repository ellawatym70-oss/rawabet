import { Suspense } from "react";
import type { Metadata } from "next";
import { getImageProps } from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import { getPublicSiteUrl } from "@/lib/env";
import { getSectionByType } from "@/lib/format/arabic";
import {
  ARTICLE_COVER_SIZES,
  buildArticleJsonLd,
  canOptimizeArticleCover,
  serializeJsonLd,
} from "@/lib/public/article-helpers";
import {
  getPublishedArticleBySlug,
  getPublishedRedirectSlug,
} from "@/lib/public/article-queries";
import { ArticleReaderClient, ArticleReaderLoading } from "@/components/public/article/ArticleReaderClient";

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

function safeDecodeSlug(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function generateMetadata({
  params,
}: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const decoded = safeDecodeSlug(slug);
  const article = await getPublishedArticleBySlug(decoded);

  if (!article) {
    return { title: "مادة غير موجودة" };
  }

  const metaTitle = article.seoMeta.meta_title?.trim() || article.title;
  const metaDescription =
    article.seoMeta.meta_description?.trim() ||
    article.excerpt.trim() ||
    article.subtitle.trim() ||
    article.title;

  const siteUrl = getPublicSiteUrl()?.toString().replace(/\/+$/g, "");
  const canonicalPath = `/articles/${encodeURIComponent(article.slug)}`;
  const canonicalUrl = siteUrl ? `${siteUrl}${canonicalPath}` : canonicalPath;
  const ogImages = article.coverMedia?.url
    ? [
        {
          url: article.coverMedia.url,
          alt: article.coverMedia.altText || article.title,
        },
      ]
    : undefined;

  return {
    title: metaTitle,
    description: metaDescription,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "article",
      locale: "ar_AR",
      title: metaTitle,
      description: metaDescription,
      url: canonicalUrl,
      publishedTime: article.publishedAt ?? undefined,
      modifiedTime: article.updatedAt,
      authors: article.authors.map((a) => a.fullName),
      section: getSectionByType(article.type).label,
      images: ogImages,
    },
    twitter: {
      card: ogImages ? "summary_large_image" : "summary",
      title: metaTitle,
      description: metaDescription,
      images: ogImages ? [ogImages[0]!.url] : undefined,
    },
  };
}

async function ArticleStructuredData({ params }: ArticlePageProps) {
  const { slug } = await params;
  const decodedSlug = safeDecodeSlug(slug);
  const article = await getPublishedArticleBySlug(decodedSlug);

  if (!article) {
    const target = await getPublishedRedirectSlug(decodedSlug);
    if (target) permanentRedirect(`/articles/${encodeURIComponent(target)}`);
    notFound();
  }

  const siteUrl = getPublicSiteUrl()?.toString().replace(/\/+$/g, "");
  const sectionLabel = getSectionByType(article.type).label;

  const jsonLd = buildArticleJsonLd(
    {
      type: article.type,
      slug: article.slug,
      title: article.title,
      subtitle: article.subtitle,
      excerpt: article.excerpt,
      publishedAt: article.publishedAt,
      updatedAt: article.updatedAt,
      coverImageUrl: article.coverMedia?.url ?? null,
      sectionLabel,
      authors: article.authors.map((a) => ({
        fullName: a.fullName,
        slug: a.slug,
      })),
    },
    siteUrl
  );

  const cover = article.coverMedia;
  const coverHint = article.type === "data_report" && cover && canOptimizeArticleCover(cover.url)
    ? getImageProps({ src: cover.url, alt: cover.altText, fill: true, sizes: ARTICLE_COVER_SIZES }).props
    : null;

  return (
    <>
      {coverHint && (
        <link
          rel="preload"
          as="image"
          href={coverHint.srcSet ? undefined : coverHint.src}
          imageSrcSet={coverHint.srcSet}
          imageSizes={coverHint.sizes}
          fetchPriority="high"
        />
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
    </>
  );
}

export default function PublicArticlePage({ params }: ArticlePageProps) {
  return (
    <>
      <Suspense fallback={null}>
        <ArticleStructuredData params={params} />
      </Suspense>
      <Suspense fallback={<ArticleReaderLoading />}>
        <ArticleReaderClient />
      </Suspense>
    </>
  );
}
