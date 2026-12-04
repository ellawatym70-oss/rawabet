import { Suspense } from "react";
import { MediaScreen } from "@/components/studio/views/MediaScreen";
import { StudioViewLoading } from "@/components/studio/views/StudioView";

export default function MediaPage() {
  return (
    <Suspense fallback={<StudioViewLoading />}>
      <MediaScreen />
    </Suspense>
  );
}
