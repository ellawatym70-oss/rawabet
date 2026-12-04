import { Suspense } from "react";
import { TaxonomyScreen } from "@/components/studio/views/TaxonomyScreen";
import { StudioViewLoading } from "@/components/studio/views/StudioView";

export default function TaxonomyPage() {
  return (
    <Suspense fallback={<StudioViewLoading />}>
      <TaxonomyScreen />
    </Suspense>
  );
}
