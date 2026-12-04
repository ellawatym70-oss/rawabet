"use client";

import {
  TeamManagerClient,
} from "@/components/studio/team/TeamManagerClient";
import { StudioView } from "./StudioView";

export function TeamScreen() {
  return (
    <StudioView view="team">
      {(data) => <TeamManagerClient {...data} />}
    </StudioView>
  );
}
