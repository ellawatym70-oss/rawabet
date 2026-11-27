import type { EditorialArticleType } from "@/components/ui/Badge";

export interface SavedReadingItem {
  slug: string;
  title: string;
  type: EditorialArticleType;
  kicker: string;
  readingTimeMin: number;
  savedAt: string;
}

const STORAGE_KEY = "rawabet:saved-reading-list:v1";
const CHANGE_EVENT = "rawabet-bookmarks-change";
const EMPTY_SNAPSHOT: SavedReadingItem[] = [];

let cachedRaw: string | null = null;
let cachedParsed: SavedReadingItem[] = EMPTY_SNAPSHOT;

function readBookmarksFromStorage(): SavedReadingItem[] {
  if (typeof window === "undefined") {
    return EMPTY_SNAPSHOT;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      cachedRaw = null;
      cachedParsed = EMPTY_SNAPSHOT;
      return EMPTY_SNAPSHOT;
    }

    if (raw === cachedRaw) {
      return cachedParsed;
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return EMPTY_SNAPSHOT;
    }

    const sanitized: SavedReadingItem[] = parsed
      .filter(
        (item): item is SavedReadingItem =>
          Boolean(item) &&
          typeof item === "object" &&
          typeof item.slug === "string" &&
          item.slug.length > 0 &&
          typeof item.title === "string" &&
          typeof item.type === "string"
      )
      .map((item) => ({
        slug: item.slug,
        title: item.title,
        type: item.type,
        kicker: typeof item.kicker === "string" ? item.kicker : "",
        readingTimeMin:
          typeof item.readingTimeMin === "number" &&
          Number.isFinite(item.readingTimeMin)
            ? Math.max(1, item.readingTimeMin)
            : 1,
        savedAt:
          typeof item.savedAt === "string"
            ? item.savedAt
            : new Date().toISOString(),
      }));

    cachedRaw = raw;
    cachedParsed = sanitized;
    return sanitized;
  } catch {
    return EMPTY_SNAPSHOT;
  }
}

function writeBookmarks(items: SavedReadingItem[]): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(items);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedParsed = items;
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Ignore storage quota or private-mode restriction gracefully
  }
}

export function subscribeBookmarks(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const handler = () => callback();
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

export function getBookmarksSnapshot(): SavedReadingItem[] {
  return readBookmarksFromStorage();
}

export function getBookmarksServerSnapshot(): SavedReadingItem[] {
  return EMPTY_SNAPSHOT;
}

export function isArticleBookmarked(
  items: SavedReadingItem[],
  slug: string
): boolean {
  return items.some((item) => item.slug === slug);
}

export function toggleBookmarkItem(
  item: Omit<SavedReadingItem, "savedAt">
): boolean {
  const current = readBookmarksFromStorage();
  const exists = current.some((entry) => entry.slug === item.slug);
  if (exists) {
    writeBookmarks(current.filter((entry) => entry.slug !== item.slug));
    return false;
  }
  const next: SavedReadingItem[] = [
    {
      ...item,
      savedAt: new Date().toISOString(),
    },
    ...current,
  ];
  writeBookmarks(next);
  return true;
}

export function removeBookmarkBySlug(slug: string): void {
  const current = readBookmarksFromStorage();
  writeBookmarks(current.filter((entry) => entry.slug !== slug));
}

export function clearAllBookmarks(): void {
  writeBookmarks([]);
}
