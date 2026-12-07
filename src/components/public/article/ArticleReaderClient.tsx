"use client";

import { useParams } from "next/navigation";
import { ArticleFooterBlocks } from "./ArticleFooterBlocks";
import { ArticleTemplateHeader } from "./ArticleTemplateHeader";
import { PublicArticleBody } from "./PublicArticleBody";
import { ReadingProgressBar } from "./ReadingProgressBar";
import { BrowserData } from "@/components/ui/BrowserData";
import { extractChapterOutline } from "@/lib/public/article-helpers";
import type { PublicArticleDetail } from "@/lib/public/article-queries";
import type { NumeralStyle } from "@/lib/format/arabic";

interface ArticleResponse {
  article: PublicArticleDetail;
  numeralStyle: NumeralStyle;
}

export function ArticleReaderLoading() {
  return (
    <div
      role="status"
      className="py-16 text-center text-[length:var(--text-meta)] text-ink-muted"
      style={{ minBlockSize: "calc(100dvh - var(--nav-height))" }}
    >
      جاري فتح المادة…
    </div>
  );
}

export function ArticleReaderClient() {
  const { slug } = useParams<{ slug: string }>();
  return (
    <BrowserData<ArticleResponse>
      url={`/api/public/articles/${encodeURIComponent(slug)}`}
      loading={<ArticleReaderLoading />}
      refreshOnFocus
      useInitialPreload
    >
      {(data) => <ArticleReader {...data} />}
    </BrowserData>
  );
}

export function ArticleReader({ article, numeralStyle, preview = false }: ArticleResponse & { preview?: boolean }) {
  const chapters = extractChapterOutline(article.contentJson);
  const showProgressBar = ["investigation", "story", "data_report"].includes(article.type);
  const datelinePrefix =
    article.type === "news" && article.typeData.location?.trim()
      ? `${article.typeData.location.trim()} — روابط`
      : "";

  return (
    <>
      {showProgressBar && !preview ? <ReadingProgressBar /> : null}

      <article
        className="mx-auto w-full overflow-x-clip px-4 py-8 md:px-6 md:py-12"
        style={{ maxWidth: "var(--container-max)" }}
      >
        <div className="space-y-10">
          <ArticleTemplateHeader
            article={article}
            chapters={chapters}
            numeralStyle={numeralStyle}
            preview={preview}
          />

          <PublicArticleBody
            contentJson={article.contentJson}
            numeralStyle={numeralStyle}
            datelinePrefix={datelinePrefix}
          />

          <ArticleFooterBlocks
            article={article}
            numeralStyle={numeralStyle}
          />
        </div>
      </article>
    </>
  );
}
