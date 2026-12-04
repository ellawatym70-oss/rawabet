"use client";

import { ArticleEditorWorkspace } from "@/components/studio/editor/ArticleEditorWorkspace";
import { SectionPickerStep } from "@/components/studio/editor/SectionPickerStep";
import { StudioView } from "./StudioView";

export function NewArticleScreen() {
  return (
    <StudioView view="article-new">
      {(data) => data.editor ? <ArticleEditorWorkspace {...data.editor} /> : <SectionPickerStep />}
    </StudioView>
  );
}
