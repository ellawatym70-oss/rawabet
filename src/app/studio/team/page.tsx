import { Suspense } from "react";
import { TeamScreen } from "@/components/studio/views/TeamScreen";
import { StudioViewLoading } from "@/components/studio/views/StudioView";

export default function TeamPage() {
  return (
    <Suspense fallback={<StudioViewLoading />}>
      <TeamScreen />
    </Suspense>
  );
}
