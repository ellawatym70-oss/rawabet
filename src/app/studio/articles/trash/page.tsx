import { Suspense } from "react";
import { ArticleTrashScreen } from "@/components/studio/articles/ArticleTrashScreen";
import { StudioViewLoading } from "@/components/studio/views/StudioView";

export default function ArticleTrashPage() {
  return (
    <Suspense fallback={<StudioViewLoading />}>
      <ArticleTrashScreen />
    </Suspense>
  );
}
