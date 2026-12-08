"use client";

import { LoadingLayout } from "@/components/ui/LoadingLayout";

import type { ReactNode } from "react";
import { useParams } from "next/navigation";
import { ArticleFooterBlocks } from "./ArticleFooterBlocks";
import { ArticleTemplateHeader } from "./ArticleTemplateHeader";
import { PublicArticleBody } from "./PublicArticleBody";
import { ReadingProgressBar } from "./ReadingProgressBar";
import { BrowserData } from "@/components/ui/BrowserData";
import {
  encodeSlugPathSegment,
  extractChapterOutline,
} from "@/lib/public/article-helpers";
import type { ArticleFooterData, PublicArticleDetail, ReadingArticle } from "@/lib/public/article-queries";
import type { NumeralStyle } from "@/lib/format/arabic";

interface ArticleResponse {
  article: PublicArticleDetail;
  numeralStyle: NumeralStyle;
}

export function ArticleReaderLoading() {
  return (
    <div className="mx-auto max-w-[var(--measure-article-max)] px-4 py-8">
      <LoadingLayout label="جاري فتح المادة…" media />
    </div>
  );
}

export function ArticleReaderClient() {
  const { slug } = useParams<{ slug: string }>();
  const url = `/api/public/articles/${encodeSlugPathSegment(slug)}`;
  return (
    <BrowserData<{ article: ReadingArticle; numeralStyle: NumeralStyle }>
      url={`${url}?part=reading`}
      loading={<ArticleReaderLoading />}
      refreshOnFocus
      useInitialPreload
    >
      {({ article, numeralStyle }) => (
        <ArticleReadingLayout article={article} numeralStyle={numeralStyle}>
          <BrowserData<ArticleFooterData> url={`${url}?part=footer`} loading={<LoadingLayout label="جاري تحميل المصادر والمواد المرتبطة…" />} refreshOnFocus>
            {(footer) => <ArticleFooterBlocks article={{ ...footer, authors: article.authors }} numeralStyle={numeralStyle} />}
          </BrowserData>
        </ArticleReadingLayout>
      )}
    </BrowserData>
  );
}

export function ArticleReader({ article, numeralStyle, preview = false }: ArticleResponse & { preview?: boolean }) {
  return (
    <ArticleReadingLayout article={article} numeralStyle={numeralStyle} preview={preview}>
      <ArticleFooterBlocks article={article} numeralStyle={numeralStyle} />
    </ArticleReadingLayout>
  );
}

function ArticleReadingLayout({ article, numeralStyle, preview = false, children }: {
  article: ReadingArticle; numeralStyle: NumeralStyle; preview?: boolean; children: ReactNode;
}) {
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

          {children}
        </div>
      </article>
    </>
  );
}
