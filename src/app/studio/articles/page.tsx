import { Suspense } from "react";
import { ArticleListScreen } from "@/components/studio/views/ArticleListScreen";
import { StudioViewLoading } from "@/components/studio/views/StudioView";

export default function ArticleListPage() {
  return (
    <Suspense fallback={<StudioViewLoading />}>
      <ArticleListScreen />
    </Suspense>
  );
}
