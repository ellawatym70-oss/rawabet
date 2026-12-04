"use client";

import { MediaLibraryClient } from "@/components/studio/media/MediaLibraryClient";
import { StudioView } from "./StudioView";

export function MediaScreen() {
  return (
    <StudioView view="media">
      {(data) => <MediaLibraryClient {...data} />}
    </StudioView>
  );
}
