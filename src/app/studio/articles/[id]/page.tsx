import { Suspense } from "react";
import { EditArticleScreen } from "@/components/studio/views/EditArticleScreen";
import { StudioViewLoading } from "@/components/studio/views/StudioView";

export default function EditArticlePage() {
  return (
    <Suspense fallback={<StudioViewLoading />}>
      <EditArticleScreen />
    </Suspense>
  );
}
