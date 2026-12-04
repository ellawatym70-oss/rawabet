"use client";

import { SettingsClient } from "@/components/studio/settings/SettingsClient";
import { StudioView } from "./StudioView";

export function SettingsScreen() {
  return (
    <StudioView view="settings">
      {(data) => <SettingsClient {...data} />}
    </StudioView>
  );
}
