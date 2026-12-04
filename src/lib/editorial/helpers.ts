export const MAX_MEDIA_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_MEDIA_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

export type AllowedMediaMime = (typeof ALLOWED_MEDIA_MIME_TYPES)[number];

export interface TipTapNodeLike {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  content?: TipTapNodeLike[];
}

interface MediaFileInput {
  mimeType: string;
  sizeBytes: number;
}

interface MediaValidationInput extends MediaFileInput {
  altText?: string;
  caption?: string;
  credit?: string;
  license?: string;
}

type MediaFileResult =
  | { valid: true; mimeType: AllowedMediaMime }
  | {
      valid: false;
      code:
        | "VIDEO_NOT_ALLOWED"
        | "UNSUPPORTED_MIME"
        | "EMPTY_FILE"
        | "FILE_TOO_LARGE";
      error: string;
    };

export type MediaValidationResult = MediaFileResult | {
  valid: false;
  code: "MISSING_ALT_TEXT" | "MISSING_CAPTION" | "MISSING_CREDIT" | "MISSING_LICENSE";
  error: string;
};

const requiredMediaFields = [
  { field: "altText", code: "MISSING_ALT_TEXT", error: "أضف الوصف البديل للصورة." },
  { field: "caption", code: "MISSING_CAPTION", error: "أضف تعليقاً أسفل الصورة." },
  { field: "credit", code: "MISSING_CREDIT", error: "أضف اسم المصوّر أو مصدر الصورة." },
  { field: "license", code: "MISSING_LICENSE", error: "حدّد ترخيص استخدام الصورة." },
] as const;

function pushNonEmptyString(target: string[], value: unknown): void {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.length > 0) {
      target.push(trimmed);
    }
  }
}

function collectTipTapText(node: TipTapNodeLike | null | undefined, parts: string[]): void {
  if (!node || typeof node !== "object") {
    return;
  }

  if (typeof node.text === "string" && node.text.length > 0) {
    parts.push(node.text);
  }

  const attrs = node.attrs && typeof node.attrs === "object" ? node.attrs : null;

  switch (node.type) {
    case "hardBreak":
      parts.push(" ");
      break;
    case "youtubeBlock":
      if (attrs) {
        pushNonEmptyString(parts, attrs.title);
        pushNonEmptyString(parts, attrs.caption);
      }
      break;
    case "pullStatBlock":
      if (attrs) {
        pushNonEmptyString(parts, attrs.value);
        pushNonEmptyString(parts, attrs.label);
        pushNonEmptyString(parts, attrs.sourceName);
      }
      break;
    case "qaBlock":
      if (attrs) {
        pushNonEmptyString(parts, attrs.speaker);
        pushNonEmptyString(parts, attrs.question);
        pushNonEmptyString(parts, attrs.answer);
      }
      break;
    case "image":
    case "editorialImage":
      if (attrs) {
        pushNonEmptyString(parts, attrs.alt);
        pushNonEmptyString(parts, attrs.caption);
        pushNonEmptyString(parts, attrs.credit);
      }
      break;
    case "chapterBreak":
      if (attrs) {
        pushNonEmptyString(parts, attrs.label);
        pushNonEmptyString(parts, attrs.title);
      }
      break;
    case "calloutBox":
      if (attrs) {
        pushNonEmptyString(parts, attrs.title);
        pushNonEmptyString(parts, attrs.body);
        pushNonEmptyString(parts, attrs.sourceLabel);
      }
      break;
    case "timelineBlock":
      if (attrs) {
        pushNonEmptyString(parts, attrs.title);
        if (Array.isArray(attrs.items)) {
          for (const item of attrs.items) {
            if (item && typeof item === "object") {
              const entry = item as Record<string, unknown>;
              pushNonEmptyString(parts, entry.date);
              pushNonEmptyString(parts, entry.heading);
              pushNonEmptyString(parts, entry.detail);
            }
          }
        }
      }
      break;
    case "dataChartBlock":
      if (attrs) {
        pushNonEmptyString(parts, attrs.title);
        pushNonEmptyString(parts, attrs.unit);
        pushNonEmptyString(parts, attrs.sourceName);
        if (Array.isArray(attrs.rows)) {
          for (const row of attrs.rows) {
            if (row && typeof row === "object") {
              const entry = row as Record<string, unknown>;
              pushNonEmptyString(parts, entry.label);
            }
          }
        }
      }
      break;
    case "relatedArticleBlock":
      if (attrs) {
        pushNonEmptyString(parts, attrs.title);
      }
      break;
    case "glossaryTerm":
      if (attrs) {
        pushNonEmptyString(parts, attrs.term);
      }
      break;
    default:
      break;
  }

  if (Array.isArray(node.content)) {
    for (const child of node.content) {
      collectTipTapText(child, parts);
    }
    if (
      node.type === "paragraph" ||
      node.type === "heading" ||
      node.type === "blockquote" ||
      node.type === "listItem"
    ) {
      parts.push(" ");
    }
  }
}

/**
 * Walks TipTap JSON (including custom blocks like pullStatBlock, qaBlock,
 * youtubeBlock, and image) and extracts clean normalized plain text for
 * articles.content_text and Arabic search indexing.
 */
export function extractPlainTextFromTipTap(contentJson: unknown): string {
  if (!contentJson || typeof contentJson !== "object") {
    return "";
  }

  const parts: string[] = [];
  collectTipTapText(contentJson as TipTapNodeLike, parts);
  return parts
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Computes Arabic editorial reading time (~200 words/min, minimum 1 minute).
 */
export function calculateReadingTimeMinutes(plainText: string): number {
  if (typeof plainText !== "string") {
    return 1;
  }
  const trimmed = plainText.trim();
  if (!trimmed) {
    return 1;
  }

  const words = trimmed.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

/**
 * Generates a URL-safe slug preserving Arabic letters & numerals while stripping
 * diacritics, tatweel, unsafe URL delimiters, and repeated hyphens.
 */
export function generateEditorialSlug(title: string): string {
  const normalized = (typeof title === "string" ? title : "")
    .normalize("NFKC")
    .trim()
    .replace(/[\u064B-\u065F\u0670\u0640]+/g, "")
    .replace(/[^\p{L}\p{N}\s-]+/gu, " ")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .toLowerCase()
    .replace(/^-+|-+$/g, "");

  if (!normalized) {
    return `article-${Date.now().toString(36)}`;
  }

  if (normalized.length <= 80) {
    return normalized;
  }

  const sliced = normalized.slice(0, 80).replace(/-+$/g, "");
  return sliced || normalized.slice(0, 80);
}

/**
 * Validates the image type and the file size before decoding the preview.
 * Explicitly blocks video files in favor of zero-egress YouTube embeds.
 */
export function validateMediaFile(input: MediaFileInput): MediaFileResult {
  const normalizedMime =
    (typeof input.mimeType === "string" ? input.mimeType : "")
      .split(";")[0]
      ?.trim()
      .toLowerCase() ?? "";

  if (normalizedMime.startsWith("video/")) {
    return {
      valid: false,
      code: "VIDEO_NOT_ALLOWED",
      error: "الفيديوهات تُضاف عبر رابط يوتيوب داخل المحرر لتوفير الاستهلاك.",
    };
  }

  const isAllowed = (ALLOWED_MEDIA_MIME_TYPES as readonly string[]).includes(
    normalizedMime
  );
  if (!isAllowed) {
    return {
      valid: false,
      code: "UNSUPPORTED_MIME",
      error:
        "صيغة الملف غير مدعومة. الصيغ المسموحة للصور هي JPEG وPNG وWebP وAVIF فقط.",
    };
  }

  if (
    typeof input.sizeBytes !== "number" ||
    !Number.isFinite(input.sizeBytes) ||
    input.sizeBytes <= 0
  ) {
    return {
      valid: false,
      code: "EMPTY_FILE",
      error: "الملف المحدد فارغ أو غير صالح.",
    };
  }

  if (input.sizeBytes > MAX_MEDIA_SIZE_BYTES) {
    return {
      valid: false,
      code: "FILE_TOO_LARGE",
      error: "حجم الصورة يتجاوز الحد الأقصى المسموح به (5 ميجابايت).",
    };
  }

  return {
    valid: true,
    mimeType: normalizedMime as AllowedMediaMime,
  };
}

export function validateMediaUpload(input: MediaValidationInput): MediaValidationResult {
  const fileResult = validateMediaFile(input);
  if (!fileResult.valid) return fileResult;

  for (const { field, code, error } of requiredMediaFields) {
    const value = input[field];
    if (typeof value !== "string" || !value.trim()) {
      return { valid: false, code, error };
    }
  }

  return fileResult;
}

/**
 * Server-side binary signature check so spoofed file extensions/Content-Type
 * headers (e.g., an MP4 video renamed to .png) cannot bypass validation.
 */
export function detectImageMimeFromBytes(
  bytes: Uint8Array
): AllowedMediaMime | null {
  if (!(bytes instanceof Uint8Array) || bytes.length < 4) {
    return null;
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  // AVIF: ISO BMFF box ....ftyp(avif|avis)
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const brand = String.fromCharCode(
      bytes[8] ?? 0,
      bytes[9] ?? 0,
      bytes[10] ?? 0,
      bytes[11] ?? 0
    );
    if (brand === "avif" || brand === "avis") {
      return "image/avif";
    }
  }

  return null;
}

export function getExtensionForMime(mime: AllowedMediaMime): string {
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/avif":
      return "avif";
  }
}
