import { Suspense } from "react";
import { OverviewScreen } from "@/components/studio/views/OverviewScreen";
import { StudioViewLoading } from "@/components/studio/views/StudioView";

export default function OverviewPage() {
  return (
    <Suspense fallback={<StudioViewLoading />}>
      <OverviewScreen />
    </Suspense>
  );
}
