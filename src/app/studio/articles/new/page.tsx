import { Suspense } from "react";
import { NewArticleScreen } from "@/components/studio/views/NewArticleScreen";
import { StudioViewLoading } from "@/components/studio/views/StudioView";

export default function NewArticlePage() {
  return (
    <Suspense fallback={<StudioViewLoading />}>
      <NewArticleScreen />
    </Suspense>
  );
}
