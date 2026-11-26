"use client";

import { useState } from "react";
import Image from "next/image";
import {
  ArrowDown,
  ArrowUp,
  Image as ImageIcon,
  Monitor,
  Plus,
  Smartphone,
  Tablet,
  Trash2,
  X,
} from "lucide-react";
import {
  ARTICLE_TYPE_META,
  type EditorialArticleStatus,
  type EditorialArticleType,
} from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { generateEditorialSlug } from "@/lib/editorial/helpers";
import type { PublishChecklistResult } from "@/lib/editorial/publish-gate";
import {
  getMediaPublicUrl,
  SOURCE_KIND_LABELS,
  type ArticleRevisionItem,
  type ArticleSeoMeta,
  type ArticleSourceInput,
  type ArticleTypeData,
  type MediaAssetRow,
  type ReviewNoteItem,
  type SourceKind,
  type TaxonomyAngle,
  type TaxonomyAxis,
} from "@/lib/editorial/types";
import { MediaPickerModal } from "../MediaPickerModal";
import { ReadOnlyArticleRenderer } from "./ReadOnlyArticleRenderer";
import { ReviewInspectorPanel } from "./ReviewInspectorPanel";

export type InspectorTabKey =
  | "editorial"
  | "sources"
  | "seo"
  | "preview"
  | "review";

export interface ArticleInspectorProps {
  activeTab: InspectorTabKey;
  onTabChange: (tab: InspectorTabKey) => void;
  editable: boolean;
  articleId: string | null;
  status: EditorialArticleStatus;
  axes: TaxonomyAxis[];
  angles: TaxonomyAngle[];
  type: EditorialArticleType;
  title: string;
  subtitle: string;
  excerpt: string;
  slug: string;
  readingTimeMin: number;
  axisIds: string[];
  angleIds: string[];
  tags: string[];
  coverMedia: MediaAssetRow | null;
  typeData: ArticleTypeData;
  seoMeta: ArticleSeoMeta;
  sources: ArticleSourceInput[];
  contentJson: Record<string, unknown>;
  authorName: string;
  siteHostLabel: string;
  factsReviewed: boolean;
  factsReviewedAt: string | null;
  canToggleFactsReviewed: boolean;
  togglingFacts: boolean;
  onToggleFactsReviewed: (next: boolean) => void;
  checklist: PublishChecklistResult;
  reviewNotes: ReviewNoteItem[];
  submittingNote: boolean;
  onAddReviewNote: (body: string) => Promise<boolean>;
  onUpdateReviewNoteStatus: (
    noteId: string,
    nextStatus: "resolved" | "dismissed"
  ) => Promise<void>;
  revisions: ArticleRevisionItem[];
  restoringRevisionId: string | null;
  onRestoreRevision: (revisionId: string) => Promise<void>;
  onChangeType: (next: EditorialArticleType) => void;
  onChangeSubtitle: (next: string) => void;
  onChangeExcerpt: (next: string) => void;
  onChangeSlug: (next: string) => void;
  onToggleAxis: (axisId: string) => void;
  onToggleAngle: (angleId: string) => void;
  onChangeTags: (tags: string[]) => void;
  onChangeCoverMedia: (media: MediaAssetRow | null) => void;
  onChangeTypeData: (patch: Partial<ArticleTypeData>) => void;
  onChangeSeoMeta: (patch: Partial<ArticleSeoMeta>) => void;
  onChangeSources: (sources: ArticleSourceInput[]) => void;
}

const TAB_ITEMS: Array<{ key: InspectorTabKey; label: string }> = [
  { key: "editorial", label: "البيانات التحريرية" },
  { key: "sources", label: "المصادر" },
  { key: "seo", label: "الظهور والبحث" },
  { key: "preview", label: "معاينة" },
  { key: "review", label: "المراجعة والنسخ" },
];

export function ArticleInspectorDrawer(props: ArticleInspectorProps) {
  const {
    activeTab,
    onTabChange,
    editable,
    articleId,
    status,
    axes,
    angles,
    type,
    title,
    subtitle,
    excerpt,
    slug,
    readingTimeMin,
    axisIds,
    angleIds,
    tags,
    coverMedia,
    typeData,
    seoMeta,
    sources,
    contentJson,
    authorName,
    siteHostLabel,
    factsReviewed,
    factsReviewedAt,
    canToggleFactsReviewed,
    togglingFacts,
    onToggleFactsReviewed,
    checklist,
    reviewNotes,
    submittingNote,
    onAddReviewNote,
    onUpdateReviewNoteStatus,
    revisions,
    restoringRevisionId,
    onRestoreRevision,
  } = props;

  const openNotesCount = reviewNotes.filter((n) => n.status === "open").length;

  const [tagDraft, setTagDraft] = useState("");
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<
    "mobile" | "tablet" | "desktop"
  >("desktop");

  function addTagFromDraft() {
    const clean = tagDraft.trim();
    if (!clean) return;
    if (!tags.includes(clean)) {
      props.onChangeTags([...tags, clean]);
    }
    setTagDraft("");
  }

  function addEmptySource() {
    props.onChangeSources([
      ...sources,
      {
        kind: "study",
        title: "",
        publisher: "",
        url: "",
        published_date: "",
        note: "",
        sort_order: sources.length,
      },
    ]);
  }

  function updateSourceAt(idx: number, patch: Partial<ArticleSourceInput>) {
    props.onChangeSources(
      sources.map((src, i) => (i === idx ? { ...src, ...patch } : src))
    );
  }

  function moveSource(idx: number, direction: -1 | 1) {
    const target = idx + direction;
    if (target < 0 || target >= sources.length) return;
    const copy = [...sources];
    const [removed] = copy.splice(idx, 1);
    if (!removed) return;
    copy.splice(target, 0, removed);
    props.onChangeSources(copy.map((s, i) => ({ ...s, sort_order: i })));
  }

  function removeSourceAt(idx: number) {
    props.onChangeSources(
      sources
        .filter((_, i) => i !== idx)
        .map((s, i) => ({ ...s, sort_order: i }))
    );
  }

  const axisNameMap = new Map(axes.map((a) => [a.id, a.name]));
  const selectedAxisNames = axisIds
    .map((id) => axisNameMap.get(id))
    .filter((v): v is string => Boolean(v));

  const previewWidthClass =
    previewDevice === "mobile"
      ? "max-w-[390px]"
      : previewDevice === "tablet"
        ? "max-w-[768px]"
        : "max-w-full";

  const ogTitle = seoMeta.meta_title?.trim() || title.trim() || "عنوان المادة";
  const ogDescription =
    seoMeta.meta_description?.trim() ||
    excerpt.trim() ||
    subtitle.trim() ||
    "ملخص المادة يظهر هنا عند مشاركة الرابط.";

  return (
    <aside
      aria-label="لوحة خصائص المادة"
      className="rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated"
    >
      {/* 4 Tabs */}
      <div
        role="tablist"
        aria-label="أقسام خصائص المادة"
        className="flex flex-wrap gap-1 border-b border-border-hairline bg-surface-subtle p-2"
      >
        {TAB_ITEMS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onTabChange(tab.key)}
              className={`min-h-[36px] flex-1 rounded-[var(--radius-control)] px-2.5 py-1.5 text-[length:var(--text-caption)] font-medium transition-colors duration-[var(--motion-fast)] ${
                isActive
                  ? "bg-surface-elevated text-ink-primary border border-border-hairline"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              {tab.label}
              {tab.key === "sources" && sources.length > 0 ? (
                <span className="ms-1 text-ink-muted [font-variant-numeric:tabular-nums]">
                  ({sources.length})
                </span>
              ) : null}
              {tab.key === "review" && openNotesCount > 0 ? (
                <span className="ms-1 text-status-warning [font-variant-numeric:tabular-nums]">
                  ({openNotesCount})
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="p-4 md:p-5">
        {/* TAB 1: EDITORIAL METADATA */}
        {activeTab === "editorial" ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField htmlFor="article-type-select" label="نوع المادة">
                <Select
                  id="article-type-select"
                  density="studio"
                  disabled={!editable}
                  value={type}
                  onChange={(e) =>
                    props.onChangeType(e.target.value as EditorialArticleType)
                  }
                >
                  {(
                    Object.keys(ARTICLE_TYPE_META) as EditorialArticleType[]
                  ).map((key) => (
                    <option key={key} value={key}>
                      {ARTICLE_TYPE_META[key].label}
                    </option>
                  ))}
                </Select>
              </FormField>

              <div className="flex flex-col justify-end gap-1 rounded-[var(--radius-control)] border border-border-hairline bg-surface-subtle px-3 py-2">
                <span className="text-[length:var(--text-caption)] text-ink-secondary">
                  زمن القراءة المحسوب تلقائياً
                </span>
                <span className="text-[length:var(--text-meta)] font-semibold text-ink-primary [font-variant-numeric:tabular-nums]">
                  {readingTimeMin} دقيقة قراءة
                </span>
              </div>
            </div>

            <FormField htmlFor="article-subtitle" label="العنوان الفرعي">
              <Input
                id="article-subtitle"
                density="studio"
                disabled={!editable}
                value={subtitle}
                onChange={(e) => props.onChangeSubtitle(e.target.value)}
                placeholder="جملة توضيحية تتلو العنوان الرئيسي"
              />
            </FormField>

            <FormField htmlFor="article-excerpt" label="الملخص التحريري">
              <Textarea
                id="article-excerpt"
                density="studio"
                rows={3}
                disabled={!editable}
                value={excerpt}
                onChange={(e) => props.onChangeExcerpt(e.target.value)}
                placeholder="ملخص من سطرين يوضح جوهر المادة دون إثارة"
              />
            </FormField>

            <FormField htmlFor="article-slug" label="الرابط المخصص (Slug)">
              <div className="flex gap-2">
                <Input
                  id="article-slug"
                  latinAlign
                  density="studio"
                  disabled={!editable}
                  value={slug}
                  onChange={(e) => props.onChangeSlug(e.target.value)}
                  placeholder="يتولّد تلقائياً من العنوان"
                />
                {editable ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="studio"
                    onClick={() =>
                      props.onChangeSlug(generateEditorialSlug(title))
                    }
                  >
                    توليد
                  </Button>
                ) : null}
              </div>
            </FormField>

            {/* Cover Image Picker */}
            <div className="space-y-2 border-t border-border-hairline pt-4">
              <span className="block text-[length:var(--text-meta)] font-medium text-ink-primary">
                صورة الغلاف
              </span>

              {coverMedia ? (
                <div className="space-y-2.5 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-3">
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-media)] bg-surface-canvas">
                    <Image
                      src={getMediaPublicUrl(coverMedia.storage_path)}
                      alt={coverMedia.alt_text}
                      fill
                      sizes="400px"
                      className="object-cover"
                      style={{
                        objectPosition: `${Math.round(coverMedia.focal_x * 100)}% ${Math.round(coverMedia.focal_y * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="text-[length:var(--text-caption)] text-ink-secondary">
                    {coverMedia.alt_text}
                  </p>
                  {editable ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="compact"
                        onClick={() => setCoverPickerOpen(true)}
                      >
                        تغيير الغلاف
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="compact"
                        onClick={() => props.onChangeCoverMedia(null)}
                      >
                        إزالة الغلاف
                      </Button>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-[var(--radius-callout)] border border-dashed border-border-control bg-surface-subtle p-3">
                  <span className="text-[length:var(--text-caption)] text-ink-secondary">
                    لم تُعيّن صورة غلاف بعد.
                  </span>
                  {editable ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="compact"
                      icon={
                        <ImageIcon
                          size={14}
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      }
                      onClick={() => setCoverPickerOpen(true)}
                    >
                      اختيار صورة
                    </Button>
                  ) : null}
                </div>
              )}
            </div>

            {/* Axes */}
            <fieldset className="space-y-2 border-t border-border-hairline pt-4">
              <legend className="text-[length:var(--text-meta)] font-medium text-ink-primary">
                المحاور
              </legend>
              <div className="flex flex-wrap gap-2 pt-1">
                {axes.map((ax) => {
                  const checked = axisIds.includes(ax.id);
                  return (
                    <label
                      key={ax.id}
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border px-3 py-1.5 text-[length:var(--text-caption)] font-medium ${
                        checked
                          ? "border-accent-primary bg-surface-subtle text-ink-primary"
                          : "border-border-hairline bg-surface-canvas text-ink-secondary"
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={!editable}
                        checked={checked}
                        onChange={() => props.onToggleAxis(ax.id)}
                        className="h-4 w-4 accent-accent-primary"
                      />
                      <span>{ax.name}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* Angles */}
            <fieldset className="space-y-2 border-t border-border-hairline pt-4">
              <legend className="text-[length:var(--text-meta)] font-medium text-ink-primary">
                الزوايا
              </legend>
              <div className="grid grid-cols-1 gap-1.5 pt-1 sm:grid-cols-2">
                {angles.map((angle) => {
                  const checked = angleIds.includes(angle.id);
                  return (
                    <label
                      key={angle.id}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-control)] px-2 py-1 text-[length:var(--text-caption)] text-ink-secondary hover:bg-surface-subtle"
                    >
                      <input
                        type="checkbox"
                        disabled={!editable}
                        checked={checked}
                        onChange={() => props.onToggleAngle(angle.id)}
                        className="h-4 w-4 accent-accent-primary"
                      />
                      <span>{angle.name}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* Tags */}
            <div className="space-y-2 border-t border-border-hairline pt-4">
              <FormField htmlFor="article-tag-input" label="الوسوم">
                <div className="flex gap-2">
                  <Input
                    id="article-tag-input"
                    density="studio"
                    disabled={!editable}
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === "،" || e.key === ",") {
                        e.preventDefault();
                        addTagFromDraft();
                      }
                    }}
                    placeholder="أضف وسماً واضغط Enter"
                  />
                  {editable ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="studio"
                      onClick={addTagFromDraft}
                    >
                      إضافة
                    </Button>
                  ) : null}
                </div>
              </FormField>

              {tags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-[var(--radius-pill)] border border-border-hairline bg-surface-subtle px-2.5 py-0.5 text-[length:var(--text-caption)] text-ink-primary"
                    >
                      <span>{tag}</span>
                      {editable ? (
                        <button
                          type="button"
                          onClick={() =>
                            props.onChangeTags(tags.filter((t) => t !== tag))
                          }
                          aria-label={`حذف وسم ${tag}`}
                          className="text-ink-muted hover:text-status-danger"
                        >
                          <X size={12} strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      ) : null}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Dynamic Type-Specific Fields (type_data) */}
            {type !== "article" ? (
              <div className="space-y-3 border-t border-border-hairline pt-4">
                <p className="text-[length:var(--text-meta)] font-semibold text-ink-primary">
                  حقول {ARTICLE_TYPE_META[type].label} المخصّصة
                </p>

                {type === "news" ? (
                  <>
                    <FormField htmlFor="td-source-name" label="مصدر الخبر">
                      <Input
                        id="td-source-name"
                        density="studio"
                        disabled={!editable}
                        value={typeData.source_name ?? ""}
                        onChange={(e) =>
                          props.onChangeTypeData({ source_name: e.target.value })
                        }
                      />
                    </FormField>
                    <FormField htmlFor="td-location" label="المكان">
                      <Input
                        id="td-location"
                        density="studio"
                        disabled={!editable}
                        value={typeData.location ?? ""}
                        onChange={(e) =>
                          props.onChangeTypeData({ location: e.target.value })
                        }
                      />
                    </FormField>
                  </>
                ) : null}

                {type === "investigation" ? (
                  <>
                    <FormField htmlFor="td-question" label="سؤال التحقيق">
                      <Input
                        id="td-question"
                        density="studio"
                        disabled={!editable}
                        value={typeData.question ?? ""}
                        onChange={(e) =>
                          props.onChangeTypeData({ question: e.target.value })
                        }
                      />
                    </FormField>
                    <FormField
                      htmlFor="td-methodology"
                      label="المنهجية (ماذا فحصنا؟)"
                    >
                      <Textarea
                        id="td-methodology"
                        density="studio"
                        rows={3}
                        disabled={!editable}
                        value={typeData.methodology ?? ""}
                        onChange={(e) =>
                          props.onChangeTypeData({ methodology: e.target.value })
                        }
                      />
                    </FormField>
                    <FormField htmlFor="td-started-at" label="تاريخ بدء التحقيق">
                      <Input
                        id="td-started-at"
                        type="date"
                        density="studio"
                        disabled={!editable}
                        value={typeData.started_at ?? ""}
                        onChange={(e) =>
                          props.onChangeTypeData({ started_at: e.target.value })
                        }
                      />
                    </FormField>
                  </>
                ) : null}

                {type === "interview" ? (
                  <>
                    <FormField htmlFor="td-guest-name" label="اسم الضيف">
                      <Input
                        id="td-guest-name"
                        density="studio"
                        disabled={!editable}
                        value={typeData.guest_name ?? ""}
                        onChange={(e) =>
                          props.onChangeTypeData({ guest_name: e.target.value })
                        }
                      />
                    </FormField>
                    <FormField htmlFor="td-guest-role" label="الصفة / المنصب">
                      <Input
                        id="td-guest-role"
                        density="studio"
                        disabled={!editable}
                        value={typeData.guest_role ?? ""}
                        onChange={(e) =>
                          props.onChangeTypeData({ guest_role: e.target.value })
                        }
                      />
                    </FormField>
                    <FormField htmlFor="td-guest-bio" label="نبذة الضيف">
                      <Textarea
                        id="td-guest-bio"
                        density="studio"
                        rows={2}
                        disabled={!editable}
                        value={typeData.guest_bio ?? ""}
                        onChange={(e) =>
                          props.onChangeTypeData({ guest_bio: e.target.value })
                        }
                      />
                    </FormField>
                    <FormField htmlFor="td-interview-date" label="تاريخ الحوار">
                      <Input
                        id="td-interview-date"
                        type="date"
                        density="studio"
                        disabled={!editable}
                        value={typeData.interview_date ?? ""}
                        onChange={(e) =>
                          props.onChangeTypeData({
                            interview_date: e.target.value,
                          })
                        }
                      />
                    </FormField>
                  </>
                ) : null}

                {type === "story" ? (
                  <>
                    <FormField htmlFor="td-narrator" label="الراوي / الشخصية">
                      <Input
                        id="td-narrator"
                        density="studio"
                        disabled={!editable}
                        value={typeData.narrator ?? ""}
                        onChange={(e) =>
                          props.onChangeTypeData({ narrator: e.target.value })
                        }
                      />
                    </FormField>
                    <FormField htmlFor="td-duration" label="المدة الزمنية">
                      <Input
                        id="td-duration"
                        density="studio"
                        disabled={!editable}
                        value={typeData.duration ?? ""}
                        onChange={(e) =>
                          props.onChangeTypeData({ duration: e.target.value })
                        }
                        placeholder="مثال: 7 أيام دون هاتف ذكي"
                      />
                    </FormField>
                  </>
                ) : null}

                {type === "data_report" ? (
                  <>
                    <FormField htmlFor="td-data-source" label="مصدر البيانات">
                      <Input
                        id="td-data-source"
                        density="studio"
                        disabled={!editable}
                        value={typeData.data_source ?? ""}
                        onChange={(e) =>
                          props.onChangeTypeData({ data_source: e.target.value })
                        }
                      />
                    </FormField>
                    <FormField htmlFor="td-collected-at" label="تاريخ الجمع">
                      <Input
                        id="td-collected-at"
                        type="date"
                        density="studio"
                        disabled={!editable}
                        value={typeData.collected_at ?? ""}
                        onChange={(e) =>
                          props.onChangeTypeData({
                            collected_at: e.target.value,
                          })
                        }
                      />
                    </FormField>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* TAB 2: SOURCES */}
        {activeTab === "sources" ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[length:var(--text-caption)] text-ink-secondary">
                أدرج كل دراسة أو وثيقة أو رابط استندت إليه المادة.
              </p>
              {editable ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="compact"
                  icon={<Plus size={14} strokeWidth={1.75} aria-hidden="true" />}
                  onClick={addEmptySource}
                >
                  إضافة مصدر
                </Button>
              ) : null}
            </div>

            {sources.length === 0 ? (
              <div className="rounded-[var(--radius-callout)] border border-dashed border-border-control bg-surface-subtle p-5 text-center text-[length:var(--text-meta)] text-ink-secondary">
                لا مصادر مضافة بعد لهذه المسودة.
              </div>
            ) : (
              <div className="space-y-4">
                {sources.map((src, idx) => (
                  <div
                    key={src.id ?? `draft-src-${idx}`}
                    className="space-y-3 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-4"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-border-hairline pb-2">
                      <span className="text-[length:var(--text-caption)] font-semibold text-ink-primary [font-variant-numeric:tabular-nums]">
                        مصدر #{idx + 1}
                      </span>

                      {editable ? (
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="compact"
                            disabled={idx === 0}
                            onClick={() => moveSource(idx, -1)}
                            aria-label="تحريك المصدر لأعلى"
                            icon={
                              <ArrowUp
                                size={14}
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                            }
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="compact"
                            disabled={idx === sources.length - 1}
                            onClick={() => moveSource(idx, 1)}
                            aria-label="تحريك المصدر لأسفل"
                            icon={
                              <ArrowDown
                                size={14}
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                            }
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="compact"
                            onClick={() => removeSourceAt(idx)}
                            aria-label="حذف المصدر"
                            icon={
                              <Trash2
                                size={14}
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                            }
                          />
                        </div>
                      ) : null}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <FormField
                        htmlFor={`src-kind-${idx}`}
                        label="نوع المصدر"
                      >
                        <Select
                          id={`src-kind-${idx}`}
                          density="studio"
                          disabled={!editable}
                          value={src.kind}
                          onChange={(e) =>
                            updateSourceAt(idx, {
                              kind: e.target.value as SourceKind,
                            })
                          }
                        >
                          {(Object.keys(SOURCE_KIND_LABELS) as SourceKind[]).map(
                            (k) => (
                              <option key={k} value={k}>
                                {SOURCE_KIND_LABELS[k]}
                              </option>
                            )
                          )}
                        </Select>
                      </FormField>

                      <FormField
                        htmlFor={`src-date-${idx}`}
                        label="تاريخ النشر"
                      >
                        <Input
                          id={`src-date-${idx}`}
                          type="date"
                          density="studio"
                          disabled={!editable}
                          value={src.published_date ?? ""}
                          onChange={(e) =>
                            updateSourceAt(idx, {
                              published_date: e.target.value || null,
                            })
                          }
                        />
                      </FormField>

                      <FormField
                        htmlFor={`src-title-${idx}`}
                        label="عنوان المصدر"
                        required
                        className="sm:col-span-2"
                      >
                        <Input
                          id={`src-title-${idx}`}
                          density="studio"
                          disabled={!editable}
                          value={src.title}
                          onChange={(e) =>
                            updateSourceAt(idx, { title: e.target.value })
                          }
                          placeholder="عنوان الدراسة أو الوثيقة أو المرجع"
                        />
                      </FormField>

                      <FormField
                        htmlFor={`src-pub-${idx}`}
                        label="الجهة الناشرة"
                      >
                        <Input
                          id={`src-pub-${idx}`}
                          density="studio"
                          disabled={!editable}
                          value={src.publisher}
                          onChange={(e) =>
                            updateSourceAt(idx, { publisher: e.target.value })
                          }
                          placeholder="مثال: جامعة أو مجلة علمية"
                        />
                      </FormField>

                      <FormField htmlFor={`src-url-${idx}`} label="الرابط">
                        <Input
                          id={`src-url-${idx}`}
                          latinAlign
                          density="studio"
                          disabled={!editable}
                          value={src.url ?? ""}
                          onChange={(e) =>
                            updateSourceAt(idx, { url: e.target.value || null })
                          }
                          placeholder="https://..."
                        />
                      </FormField>

                      <FormField
                        htmlFor={`src-note-${idx}`}
                        label="ملاحظة منهجية (اختياري)"
                        className="sm:col-span-2"
                      >
                        <Input
                          id={`src-note-${idx}`}
                          density="studio"
                          disabled={!editable}
                          value={src.note}
                          onChange={(e) =>
                            updateSourceAt(idx, { note: e.target.value })
                          }
                        />
                      </FormField>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {/* TAB 3: SEO & OPEN GRAPH */}
        {activeTab === "seo" ? (
          <div className="space-y-5">
            <FormField
              htmlFor="seo-meta-title"
              label="عنوان محركات البحث (Meta Title)"
              hint="يوصى بأن يكون واضحاً وتحت 65 حرفاً."
            >
              <Input
                id="seo-meta-title"
                density="studio"
                disabled={!editable}
                value={seoMeta.meta_title ?? ""}
                onChange={(e) =>
                  props.onChangeSeoMeta({ meta_title: e.target.value })
                }
                placeholder={title || "عنوان المادة في نتائج البحث"}
              />
            </FormField>

            <FormField
              htmlFor="seo-meta-desc"
              label="الوصف التعريفي (Meta Description)"
              hint="يوصى بأن يكون موجزاً وصادقاً بين 120 و160 حرفاً."
            >
              <Textarea
                id="seo-meta-desc"
                density="studio"
                rows={3}
                disabled={!editable}
                value={seoMeta.meta_description ?? ""}
                onChange={(e) =>
                  props.onChangeSeoMeta({ meta_description: e.target.value })
                }
                placeholder={excerpt || "وصف المادة عند المشاركة في الشبكات"}
              />
            </FormField>

            {/* Open Graph Share Preview Card */}
            <div className="space-y-2 border-t border-border-hairline pt-4">
              <p className="text-[length:var(--text-caption)] font-medium text-ink-secondary">
                معاينة بطاقة المشاركة الاجتماعية (Open Graph)
              </p>

              <div className="overflow-hidden rounded-[var(--radius-callout)] border border-border-hairline bg-surface-canvas">
                {coverMedia ? (
                  <div className="relative aspect-[1.91/1] w-full border-b border-border-hairline bg-surface-subtle">
                    <Image
                      src={getMediaPublicUrl(coverMedia.storage_path)}
                      alt={coverMedia.alt_text}
                      fill
                      sizes="420px"
                      className="object-cover"
                      style={{
                        objectPosition: `${Math.round(coverMedia.focal_x * 100)}% ${Math.round(coverMedia.focal_y * 100)}%`,
                      }}
                    />
                  </div>
                ) : null}
                <div className="space-y-1.5 p-4">
                  <p className="text-[length:var(--text-caption)] text-ink-muted">
                    <bdi>{siteHostLabel}</bdi>
                  </p>
                  <p className="font-article text-[length:var(--text-h3)] font-bold leading-[var(--leading-h3)] text-ink-primary">
                    {ogTitle}
                  </p>
                  <p className="line-clamp-2 text-[length:var(--text-caption)] text-ink-secondary">
                    {ogDescription}
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* TAB 4: RESPONSIVE READ-MODE PREVIEW */}
        {activeTab === "preview" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[length:var(--text-caption)] font-medium text-ink-secondary">
                معاينة القراءة الهادئة (Read Mode)
              </p>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant={previewDevice === "mobile" ? "primary" : "secondary"}
                  size="compact"
                  onClick={() => setPreviewDevice("mobile")}
                  icon={
                    <Smartphone
                      size={14}
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  }
                >
                  موبايل 390px
                </Button>
                <Button
                  type="button"
                  variant={previewDevice === "tablet" ? "primary" : "secondary"}
                  size="compact"
                  onClick={() => setPreviewDevice("tablet")}
                  icon={
                    <Tablet size={14} strokeWidth={1.5} aria-hidden="true" />
                  }
                >
                  تابلت 768px
                </Button>
                <Button
                  type="button"
                  variant={
                    previewDevice === "desktop" ? "primary" : "secondary"
                  }
                  size="compact"
                  onClick={() => setPreviewDevice("desktop")}
                  icon={
                    <Monitor size={14} strokeWidth={1.5} aria-hidden="true" />
                  }
                >
                  حاسوب
                </Button>
              </div>
            </div>

            <ReadOnlyArticleRenderer
              title={title}
              subtitle={subtitle}
              type={type}
              authorName={authorName}
              readingTimeMin={readingTimeMin}
              coverMedia={coverMedia}
              contentJson={contentJson}
              sources={sources}
              axisNames={selectedAxisNames}
              viewportWidthClass={previewWidthClass}
            />
          </div>
        ) : null}

        {/* TAB 5: WORKFLOW QUALITY GATE, FACT CHECK, REVIEW NOTES & REVISIONS */}
        {activeTab === "review" ? (
          <ReviewInspectorPanel
            articleId={articleId}
            status={status}
            editable={editable}
            factsReviewed={factsReviewed}
            factsReviewedAt={factsReviewedAt}
            canToggleFactsReviewed={canToggleFactsReviewed}
            togglingFacts={togglingFacts}
            onToggleFactsReviewed={onToggleFactsReviewed}
            checklist={checklist}
            reviewNotes={reviewNotes}
            submittingNote={submittingNote}
            onAddReviewNote={onAddReviewNote}
            onUpdateReviewNoteStatus={onUpdateReviewNoteStatus}
            revisions={revisions}
            restoringRevisionId={restoringRevisionId}
            onRestoreRevision={onRestoreRevision}
          />
        ) : null}
      </div>

      <MediaPickerModal
        open={coverPickerOpen}
        onOpenChange={setCoverPickerOpen}
        selectedMediaId={coverMedia?.id ?? null}
        title="اختيار صورة الغلاف للمادة"
        onSelect={({ asset }) => {
          props.onChangeCoverMedia(asset);
        }}
      />
    </aside>
  );
}
