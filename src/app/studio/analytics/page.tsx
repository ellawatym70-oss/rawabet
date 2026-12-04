import { Suspense } from "react";
import { AnalyticsScreen } from "@/components/studio/views/AnalyticsScreen";
import { StudioViewLoading } from "@/components/studio/views/StudioView";

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<StudioViewLoading />}>
      <AnalyticsScreen />
    </Suspense>
  );
}
