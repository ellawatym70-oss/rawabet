import type {
  EditorialArticleStatus,
  EditorialArticleType,
} from "@/components/ui/Badge";
import { getPublicSupabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database";

export type SourceKind = Database["public"]["Enums"]["source_kind"];

export interface MediaAssetRow {
  id: string;
  storage_path: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  alt_text: string;
  caption: string;
  credit: string;
  license: string;
  focal_x: number;
  focal_y: number;
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaxonomyAxis {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
}

export interface TaxonomyAngle {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
}

export interface ArticleSourceInput {
  id?: string;
  kind: SourceKind;
  title: string;
  publisher: string;
  url: string | null;
  published_date: string | null;
  note: string;
  sort_order: number;
}

export interface ArticleTypeData {
  // news
  source_name?: string;
  location?: string;
  // investigation
  question?: string;
  methodology?: string;
  started_at?: string;
  // interview
  guest_name?: string;
  guest_role?: string;
  guest_bio?: string;
  interview_date?: string;
  // story
  narrator?: string;
  duration?: string;
  // data_report
  data_source?: string;
  collected_at?: string;
}

export interface ArticleSeoMeta {
  meta_title?: string;
  meta_description?: string;
}

export type ReviewNoteStatus = Database["public"]["Enums"]["review_note_status"];

export interface ReviewNoteItem {
  id: string;
  author_id: string;
  author_name: string;
  block_id: string | null;
  body: string;
  status: ReviewNoteStatus;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface ArticleRevisionItem {
  id: string;
  editor_id: string | null;
  editor_name: string;
  version: number;
  snapshot_json: Record<string, unknown>;
  change_summary: string;
  is_public_correction: boolean;
  created_at: string;
}

export interface EditableArticlePayload {
  id: string;
  type: EditorialArticleType;
  status: EditorialArticleStatus;
  title: string;
  subtitle: string;
  excerpt: string;
  slug: string;
  content_json: Record<string, unknown>;
  cover_media_id: string | null;
  reading_time_min: number;
  type_data: ArticleTypeData;
  seo_meta: ArticleSeoMeta;
  version: number;
  created_by: string;
  updated_at: string;
  published_at: string | null;
  scheduled_at: string | null;
  facts_reviewed: boolean;
  facts_reviewed_at: string | null;
  facts_reviewed_by: string | null;
  hasAuthor: boolean;
  axisIds: string[];
  angleIds: string[];
  tags: string[];
  sources: ArticleSourceInput[];
  coverMedia: MediaAssetRow | null;
  reviewNotes: ReviewNoteItem[];
  revisions: ArticleRevisionItem[];
}

export const SOURCE_KIND_LABELS: Record<SourceKind, string> = {
  study: "دراسة علمية",
  document: "وثيقة",
  interview: "مقابلة",
  link: "مرجع إلكتروني",
  data: "مجموعة بيانات",
};

/**
 * Builds the public CDN URL for an object in Supabase Storage bucket 'media'
 * without any hardcoded URLs (always read from validated NEXT_PUBLIC_SUPABASE_URL).
 */
export function getMediaPublicUrl(storagePath: string): string {
  const { url } = getPublicSupabaseEnv();
  const base = url.replace(/\/+$/g, "");
  const cleanPath = storagePath.replace(/^\/+/g, "");
  return `${base}/storage/v1/object/public/media/${cleanPath}`;
}
