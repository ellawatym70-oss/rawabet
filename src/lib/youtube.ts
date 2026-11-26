const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const ALLOWED_YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
  "youtu.be",
]);

const BARE_YOUTUBE_HOST_RE =
  /^(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be|youtube-nocookie\.com)\//i;

/**
 * Extracts and strictly validates an 11-character YouTube video ID from a URL
 * or raw video ID string. Returns null for any non-YouTube URL, unsafe scheme,
 * malformed ID, or injection payload.
 */
export function extractYouTubeVideoId(input: string): string | null {
  if (typeof input !== "string") {
    return null;
  }

  const trimmed = input.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return null;
  }

  if (YOUTUBE_ID_RE.test(trimmed)) {
    return trimmed;
  }

  const candidateUrl =
    !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) &&
    BARE_YOUTUBE_HOST_RE.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;

  let parsed: URL;
  try {
    parsed = new URL(candidateUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  if (parsed.username || parsed.password) {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) {
    return null;
  }

  const segments = parsed.pathname.split("/").filter(Boolean);
  let videoId: string | null = null;

  if (host === "youtu.be") {
    if (segments.length === 1) {
      videoId = segments[0] ?? null;
    }
  } else if (parsed.pathname === "/watch") {
    videoId = parsed.searchParams.get("v");
  } else if (
    segments.length >= 2 &&
    (segments[0] === "shorts" ||
      segments[0] === "embed" ||
      segments[0] === "live" ||
      segments[0] === "v")
  ) {
    if (segments.length === 2) {
      videoId = segments[1] ?? null;
    }
  }

  if (!videoId || !YOUTUBE_ID_RE.test(videoId)) {
    return null;
  }

  return videoId;
}

function assertValidYouTubeId(videoId: string): string {
  const trimmed = typeof videoId === "string" ? videoId.trim() : "";
  if (!YOUTUBE_ID_RE.test(trimmed)) {
    throw new Error("Invalid YouTube video ID.");
  }
  return trimmed;
}

/**
 * Returns the privacy-enhanced youtube-nocookie embed URL mounted ONLY after user click.
 */
export function getYouTubeEmbedUrl(videoId: string): string {
  const validId = assertValidYouTubeId(videoId);
  return `https://www.youtube-nocookie.com/embed/${validId}?rel=0&modestbranding=1&autoplay=1`;
}

/**
 * Returns the lightweight static YouTube poster thumbnail URL for initial render.
 */
export function getYouTubePosterUrl(videoId: string): string {
  const validId = assertValidYouTubeId(videoId);
  return `https://i.ytimg.com/vi/${validId}/hqdefault.jpg`;
}
