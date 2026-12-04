"use client";

import { ArticleEditorWorkspace } from "@/components/studio/editor/ArticleEditorWorkspace";
import { StudioView } from "./StudioView";

export function EditArticleScreen() {
  return (
    <StudioView view="article-edit" articleId>
      {(data) => <ArticleEditorWorkspace {...data} />}
    </StudioView>
  );
}
