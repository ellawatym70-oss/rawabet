"use client";

import {
  ArticlesListClient,
} from "@/components/studio/articles/ArticlesListClient";
import { StudioView } from "./StudioView";

export function ArticleListScreen() {
  return (
    <StudioView view="article-list">
      {(data) => <ArticlesListClient {...data} />}
    </StudioView>
  );
}
