export function reconcileDraftSave<Draft extends { slug: string; sources: unknown[] }>(
  submitted: Draft,
  current: Draft,
  saved: { slug?: string; savedSources?: Draft["sources"] }
): { draft: Draft; hasPendingEdits: boolean } {
  return {
    draft: {
      ...current,
      slug: current.slug === submitted.slug ? current.slug || saved.slug || "" : current.slug,
      sources:
        current.sources === submitted.sources
          ? saved.savedSources ?? current.sources
          : current.sources,
    },
    hasPendingEdits: current !== submitted,
  };
}

function serializeDraft(value: unknown): string | undefined {
  return JSON.stringify(value, (_key, entry: unknown) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return entry;
    const fields = entry as Record<string, unknown>;
    return Object.fromEntries(Object.keys(fields).sort().map((key) => [key, fields[key]]));
  });
}

export function classifyDraftRecovery(
  value: unknown,
  serverVersion: number | null,
  serverDraft?: unknown
): "invalid" | "unchanged" | "restorable" | "version-mismatch" {
  if (!value || typeof value !== "object" || !("draft" in value)) return "invalid";
  const { draft } = value;
  if (!draft || typeof draft !== "object" || !("title" in draft) ||
      typeof draft.title !== "string") return "invalid";

  if (serverDraft && serializeDraft(draft) === serializeDraft(serverDraft)) return "unchanged";

  if (serverVersion === null || ("baseVersion" in value && value.baseVersion === serverVersion)) {
    return "restorable";
  }
  return "version-mismatch";
}
