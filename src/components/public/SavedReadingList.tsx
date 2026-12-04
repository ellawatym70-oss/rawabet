"use client";

import { usePublicChrome } from "./PublicChrome";
import { SavedListClient } from "./SavedListClient";

export function SavedReadingList() {
  const chrome = usePublicChrome();
  return <SavedListClient numeralStyle={chrome?.settings.numeralStyle.article ?? "arabic_indic"} />;
}
