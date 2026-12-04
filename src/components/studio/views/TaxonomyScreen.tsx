"use client";

import {
  TaxonomyManagerClient,
} from "@/components/studio/taxonomy/TaxonomyManagerClient";
import { StudioView } from "./StudioView";

export function TaxonomyScreen() {
  return (
    <StudioView view="taxonomy">
      {(data) => <TaxonomyManagerClient {...data} />}
    </StudioView>
  );
}
