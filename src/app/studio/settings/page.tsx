import { Suspense } from "react";
import { SettingsScreen } from "@/components/studio/views/SettingsScreen";
import { StudioViewLoading } from "@/components/studio/views/StudioView";

export default function SettingsPage() {
  return (
    <Suspense fallback={<StudioViewLoading />}>
      <SettingsScreen />
    </Suspense>
  );
}
