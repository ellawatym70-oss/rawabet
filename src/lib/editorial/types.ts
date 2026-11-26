import type {
  EditorialArticleStatus,
  EditorialArticleType,
} from "@/components/ui/Badge";
import type { UserRole } from "@/lib/auth/rbac";
import { getPublicSupabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database";

export type SourceKind = Database["public"]["Enums"]["source_kind"];
export type AuthorRole = Database["public"]["Enums"]["author_role"];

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

export interface EditorialTeamOption {
  id: string;
  full_name: string;
  role: UserRole;
  can_review_facts: boolean;
}

export interface AuthorAssignment {
  user_id: string;
  full_name?: string;
  author_role: AuthorRole;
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

export type ArticleSubtype =
  | "opinion"
  | "analysis"
  | "study_review"
  | "cultural_critique";

export type StoryFormat = "human_story" | "experiment" | "diary" | "portrait";

export interface ArticleTypeData {
  // Common highlights
  highlights?: string[];
  // news
  source_name?: string;
  location?: string;
  update_note?: string;
  // article
  article_subtype?: ArticleSubtype | "";
  show_opinion_disclaimer?: boolean;
  // investigation
  question?: string;
  methodology?: string;
  started_at?: string;
  right_of_reply_status?: string;
  // interview
  guest_name?: string;
  guest_role?: string;
  guest_bio?: string;
  guest_media_id?: string;
  guest_media_url?: string;
  interview_date?: string;
  lead_quote?: string;
  // story
  story_format?: StoryFormat | "";
  narrator?: string;
  duration?: string;
  privacy_names_changed?: boolean;
  // data_report
  data_source?: string;
  collected_at?: string;
  sample_size?: string;
  dataset_url?: string;
  methodology_note?: string;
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
  kicker: string;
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
  is_demo?: boolean;
  hasAuthor: boolean;
  authors: AuthorAssignment[];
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

export const AUTHOR_ROLE_LABELS: Record<AuthorRole, string> = {
  primary: "كاتب رئيسي",
  co_author: "مشارك",
  fact_checker: "مدقّق حقائق",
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
