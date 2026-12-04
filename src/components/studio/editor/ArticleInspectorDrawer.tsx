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
  UserPlus,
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
import { getMediaPublicUrl } from "@/lib/editorial/media-url";
import type { PublishChecklistResult } from "@/lib/editorial/publish-gate";
import {
  AUTHOR_ROLE_LABELS,
  SOURCE_KIND_LABELS,
  type ArticleRevisionItem,
  type ArticleSeoMeta,
  type ArticleSourceInput,
  type ArticleTypeData,
  type AuthorAssignment,
  type AuthorRole,
  type EditorialTeamOption,
  type MediaAssetRow,
  type ReviewNoteItem,
  type SourceKind,
  type TaxonomyAngle,
} from "@/lib/editorial/types";
import { MediaPickerModal } from "../MediaPickerModal";
import { ReadOnlyArticleRenderer } from "./ReadOnlyArticleRenderer";
import { ReviewInspectorPanel } from "./ReviewInspectorPanel";
import { TypeFieldsSection } from "./TypeFieldsSection";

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
  canSwitchType: boolean;
  articleId: string | null;
  status: EditorialArticleStatus;
  angles: TaxonomyAngle[];
  teamMembers: EditorialTeamOption[];
  type: EditorialArticleType;
  kicker: string;
  title: string;
  subtitle: string;
  excerpt: string;
  slug: string;
  readingTimeMin: number;
  authors: AuthorAssignment[];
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
  onChangeKicker: (next: string) => void;
  onChangeSubtitle: (next: string) => void;
  onChangeExcerpt: (next: string) => void;
  onChangeSlug: (next: string) => void;
  onChangeAuthors: (next: AuthorAssignment[]) => void;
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
    canSwitchType,
    articleId,
    status,
    angles,
    teamMembers,
    type,
    kicker,
    title,
    subtitle,
    excerpt,
    slug,
    readingTimeMin,
    authors,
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
  const [highlightDraft, setHighlightDraft] = useState("");
  const [selectedTeamMemberId, setSelectedTeamMemberId] = useState("");
  const [selectedAuthorRole, setSelectedAuthorRole] =
    useState<AuthorRole>("co_author");
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<
    "mobile" | "tablet" | "desktop"
  >("desktop");

  const highlights = Array.isArray(typeData.highlights)
    ? typeData.highlights
    : [];

  function addTagFromDraft() {
    const clean = tagDraft.trim();
    if (!clean) return;
    if (!tags.includes(clean)) {
      props.onChangeTags([...tags, clean]);
    }
    setTagDraft("");
  }

  function addHighlightFromDraft() {
    const clean = highlightDraft.trim();
    if (!clean) return;
    props.onChangeTypeData({ highlights: [...highlights, clean] });
    setHighlightDraft("");
  }

  function addAuthorContribution() {
    if (!selectedTeamMemberId) return;
    const member = teamMembers.find((m) => m.id === selectedTeamMemberId);
    if (!member) return;
    if (authors.some((a) => a.user_id === member.id)) {
      props.onChangeAuthors(
        authors.map((a) =>
          a.user_id === member.id
            ? { ...a, author_role: selectedAuthorRole }
            : a
        )
      );
    } else {
      props.onChangeAuthors([
        ...authors,
        {
          user_id: member.id,
          full_name: member.full_name,
          author_role: selectedAuthorRole,
          sort_order: authors.length,
        },
      ]);
    }
    setSelectedTeamMemberId("");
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

  const resolvedAuthorByline =
    authors.length > 0
      ? authors
          .filter((a) => a.author_role !== "fact_checker")
          .map((a) => a.full_name)
          .filter(Boolean)
          .join("، ") || authorName
      : authorName;

  return (
    <aside
      aria-label="لوحة خصائص المادة"
      className="rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated"
    >
      {/* 5 Tabs */}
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
              <FormField htmlFor="article-type-select" label="القسم الصحفي">
                <Select
                  id="article-type-select"
                  density="studio"
                  disabled={!editable || !canSwitchType}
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

            <FormField
              htmlFor="article-kicker"
              label="الوسم الافتتاحي فوق العنوان (Kicker)"
              hint="كلمة أو جملة موجزة تمهّد للقصة أو الملف (اختياري)."
            >
              <Input
                id="article-kicker"
                density="studio"
                disabled={!editable}
                value={kicker}
                onChange={(e) => props.onChangeKicker(e.target.value)}
                placeholder="مثال: متابعة خاصة · تحقيق ميداني"
              />
            </FormField>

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

            {/* Highlights (أبرز النقاط) */}
            <div className="space-y-2 border-t border-border-hairline pt-4">
              <span className="block text-[length:var(--text-meta)] font-medium text-ink-primary">
                أبرز النقاط (اختياري)
              </span>
              {editable ? (
                <div className="flex gap-2">
                  <Input
                    density="studio"
                    value={highlightDraft}
                    onChange={(e) => setHighlightDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addHighlightFromDraft();
                      }
                    }}
                    placeholder="أضف نقطة خلاصة ثم اضغط إدخال"
                    aria-label="إضافة نقطة بارزة"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="studio"
                    onClick={addHighlightFromDraft}
                  >
                    إضافة
                  </Button>
                </div>
              ) : null}

              {highlights.length > 0 ? (
                <ul className="space-y-1.5 pt-1">
                  {highlights.map((item, idx) => (
                    <li
                      key={`${item}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-[var(--radius-control)] border border-border-hairline bg-surface-subtle px-3 py-1.5 text-[length:var(--text-caption)] text-ink-primary"
                    >
                      <span>{item}</span>
                      {editable ? (
                        <button
                          type="button"
                          onClick={() =>
                            props.onChangeTypeData({
                              highlights: highlights.filter((_, i) => i !== idx),
                            })
                          }
                          aria-label="حذف النقطة"
                          className="text-ink-muted hover:text-status-danger"
                        >
                          <X size={13} aria-hidden="true" />
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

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

            {/* Type-Specific Custom Fields */}
            <TypeFieldsSection
              type={type}
              typeData={typeData}
              editable={editable}
              onChangeTypeData={props.onChangeTypeData}
            />

            {/* Multi-Contributor Attribution (article_authors) */}
            <div className="space-y-3 border-t border-border-hairline pt-4">
              <div className="flex items-center gap-2">
                <UserPlus
                  size={15}
                  strokeWidth={1.5}
                  className="text-ink-secondary"
                  aria-hidden="true"
                />
                <span className="text-[length:var(--text-meta)] font-semibold text-ink-primary">
                  فريق العمل والمساهمون
                </span>
              </div>

              {editable && teamMembers.length > 0 ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <Select
                    id="add-author-select"
                    density="studio"
                    value={selectedTeamMemberId}
                    onChange={(e) => setSelectedTeamMemberId(e.target.value)}
                    aria-label="اختيار عضو فريق"
                    className="sm:col-span-6"
                  >
                    <option value="">اختر كاتباً أو مدقّقاً...</option>
                    {teamMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name}
                      </option>
                    ))}
                  </Select>

                  <Select
                    id="add-author-role"
                    density="studio"
                    value={selectedAuthorRole}
                    onChange={(e) =>
                      setSelectedAuthorRole(e.target.value as AuthorRole)
                    }
                    aria-label="دور المساهم"
                    className="sm:col-span-4"
                  >
                    {(Object.keys(AUTHOR_ROLE_LABELS) as AuthorRole[]).map(
                      (rk) => (
                        <option key={rk} value={rk}>
                          {AUTHOR_ROLE_LABELS[rk]}
                        </option>
                      )
                    )}
                  </Select>

                  <Button
                    type="button"
                    variant="secondary"
                    size="studio"
                    disabled={!selectedTeamMemberId}
                    onClick={addAuthorContribution}
                    className="sm:col-span-2"
                  >
                    إضافة
                  </Button>
                </div>
              ) : null}

              {authors.length > 0 ? (
                <ul className="space-y-1.5">
                  {authors.map((a, idx) => (
                    <li
                      key={a.user_id}
                      className="flex items-center justify-between gap-2 rounded-[var(--radius-control)] border border-border-hairline bg-surface-subtle px-3 py-2 text-[length:var(--text-caption)]"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-ink-primary">
                          {a.full_name || "عضو تحرير"}
                        </span>
                        <span className="rounded-[var(--radius-pill)] border border-border-hairline bg-surface-elevated px-2 py-0.5 text-ink-secondary">
                          {AUTHOR_ROLE_LABELS[a.author_role]}
                        </span>
                      </div>

                      {editable && authors.length > 1 ? (
                        <button
                          type="button"
                          aria-label="إزالة المساهم"
                          onClick={() =>
                            props.onChangeAuthors(
                              authors
                                .filter((_, i) => i !== idx)
                                .map((item, i) => ({ ...item, sort_order: i }))
                            )
                          }
                          className="text-ink-muted hover:text-status-danger"
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            {/* Optional Topics (Angles) */}
            <div className="space-y-2 border-t border-border-hairline pt-4">
              <FormField
                htmlFor="article-angles-list"
                label="الموضوعات الدلالية (اختيارية)"
                hint="تساعد القرّاء في الاكتشاف والتصفية دون أن تكون شرطاً للنشر."
              >
                <div id="article-angles-list" className="flex flex-wrap gap-1.5 pt-1">
                  {angles.map((ang) => {
                    const checked = angleIds.includes(ang.id);
                    return (
                      <button
                        key={ang.id}
                        type="button"
                        disabled={!editable}
                        onClick={() => props.onToggleAngle(ang.id)}
                        aria-pressed={checked}
                        className={`min-h-[32px] rounded-[var(--radius-pill)] border px-3 text-[length:var(--text-caption)] transition-colors duration-[var(--motion-fast)] ${
                          checked
                            ? "border-accent-primary bg-surface-subtle font-medium text-accent-primary"
                            : "border-border-hairline bg-surface-canvas text-ink-secondary hover:text-ink-primary"
                        }`}
                      >
                        {ang.name}
                      </button>
                    );
                  })}
                </div>
              </FormField>
            </div>

            {/* Optional Free-form Tags */}
            <div className="space-y-2 border-t border-border-hairline pt-4">
              <FormField htmlFor="article-tag-draft" label="الوسوم المفتوحة (اختيارية)">
                <div className="flex gap-2">
                  <Input
                    id="article-tag-draft"
                    density="studio"
                    disabled={!editable}
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTagFromDraft();
                      }
                    }}
                    placeholder="اكتب وسماً واضغط Enter"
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
                        label="ملاحظة توثيقية"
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
                          placeholder="رقم الصفحة أو السياق المقتبس"
                        />
                      </FormField>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {/* TAB 3: SEO & SOCIAL PREVIEW */}
        {activeTab === "seo" ? (
          <div className="space-y-5">
            <FormField
              htmlFor="seo-title"
              label="عنوان الظهور في محركات البحث"
              hint="اتركه فارغاً لاستخدام العنوان الرئيسي تلقائياً."
            >
              <Input
                id="seo-title"
                density="studio"
                disabled={!editable}
                value={seoMeta.meta_title ?? ""}
                onChange={(e) =>
                  props.onChangeSeoMeta({ meta_title: e.target.value })
                }
                placeholder={title || "عنوان المادة"}
              />
            </FormField>

            <FormField
              htmlFor="seo-desc"
              label="الوصف التلخيصي للبحث والمشاركة (Meta / OG Description)"
            >
              <Textarea
                id="seo-desc"
                density="studio"
                rows={3}
                disabled={!editable}
                value={seoMeta.meta_description ?? ""}
                onChange={(e) =>
                  props.onChangeSeoMeta({ meta_description: e.target.value })
                }
                placeholder={excerpt || "وصف من سطرين يظهر عند المشاركة"}
              />
            </FormField>

            <div className="space-y-2 border-t border-border-hairline pt-4">
              <span className="block text-[length:var(--text-caption)] font-medium text-ink-secondary">
                معاينة بطاقة المشاركة (Open Graph)
              </span>
              <div className="overflow-hidden rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle">
                {coverMedia ? (
                  <div className="relative aspect-[1.91/1] w-full bg-surface-canvas">
                    <Image
                      src={getMediaPublicUrl(coverMedia.storage_path)}
                      alt={coverMedia.alt_text}
                      fill
                      sizes="400px"
                      className="object-cover"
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
              kicker={kicker}
              title={title}
              subtitle={subtitle}
              type={type}
              authorName={resolvedAuthorByline}
              readingTimeMin={readingTimeMin}
              coverMedia={coverMedia}
              typeData={typeData}
              contentJson={contentJson}
              sources={sources}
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
