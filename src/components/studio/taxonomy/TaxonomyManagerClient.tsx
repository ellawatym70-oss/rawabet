"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  FolderPlus,
  Image as ImageIcon,
  LayoutGrid,
  Pencil,
  Plus,
  Save,
  Tags,
  Trash2,
} from "lucide-react";
import {
  deleteAngleAction,
  deleteCollectionAction,
  deleteTagAction,
  saveAngleAction,
  saveAxisAction,
  saveTagAction,
  updateFrontpageSlotsAction,
  upsertCollectionAction,
} from "@/app/studio/taxonomy/actions";
import { MediaPickerModal } from "@/components/studio/MediaPickerModal";
import {
  ARTICLE_TYPE_META,
  Badge,
  type EditorialArticleType,
} from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { StateNotice } from "@/components/ui/StateNotice";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { generateEditorialSlug } from "@/lib/editorial/helpers";
import type {
  MediaAssetRow,
  TaxonomyAngle,
  TaxonomyAxis,
} from "@/lib/editorial/types";
import type { Database } from "@/types/database";

type CollectionStatus = Database["public"]["Enums"]["collection_status"];
export type SlotKey =
  | "hero"
  | "triad_1"
  | "triad_2"
  | "triad_3"
  | "featured_collection"
  | "featured_investigation";

export interface FrontpageSlotData {
  slot_key: SlotKey;
  article_id: string | null;
  collection_id: string | null;
  updated_at: string;
}

export interface PublishedArticleOption {
  id: string;
  title: string;
  slug: string;
  type: EditorialArticleType;
  published_at: string | null;
}

export interface StudioCollectionItem {
  id: string;
  title: string;
  slug: string;
  intro: string;
  status: CollectionStatus;
  cover_media_id: string | null;
  coverMedia: MediaAssetRow | null;
  itemArticleIds: string[];
  updated_at: string;
}

export interface StudioAxisFull extends TaxonomyAxis {
  description: string;
}

export interface StudioTagRow {
  id: string;
  name: string;
  slug: string;
}

export interface TaxonomyManagerClientProps {
  initialSlots: FrontpageSlotData[];
  publishedArticles: PublishedArticleOption[];
  collections: StudioCollectionItem[];
  axes: StudioAxisFull[];
  angles: TaxonomyAngle[];
  tags: StudioTagRow[];
}

const SLOT_METADATA: Array<{
  key: SlotKey;
  label: string;
  description: string;
  kind: "article" | "collection";
}> = [
  {
    key: "hero",
    label: "البطاقة الرئيسية الكبرى (Hero)",
    description: "المادة الافتتاحية الأبرز في أعلى الصفحة الأولى.",
    kind: "article",
  },
  {
    key: "triad_1",
    label: "ثلاثي الواجهة — الخانة الأولى",
    description: "المادة الأولى ضمن صف البطاقات الثلاثي أسفل الافتتاحية.",
    kind: "article",
  },
  {
    key: "triad_2",
    label: "ثلاثي الواجهة — الخانة الثانية",
    description: "المادة الثانية ضمن صف البطاقات الثلاثي.",
    kind: "article",
  },
  {
    key: "triad_3",
    label: "ثلاثي الواجهة — الخانة الثالثة",
    description: "المادة الثالثة ضمن صف البطاقات الثلاثي.",
    kind: "article",
  },
  {
    key: "featured_investigation",
    label: "التحقيق المميّز",
    description: "مادة تحقيق موثّق أو تقرير بيانات مختار للبروز على الصفحة الأولى.",
    kind: "article",
  },
  {
    key: "featured_collection",
    label: "الملف الخاص المختار",
    description: "ملف صحفي منشور يضم سلسلة مواد مترابطة.",
    kind: "collection",
  },
];

type TaxonomyTabKey = "curator" | "collections" | "taxonomy";

export function TaxonomyManagerClient({
  initialSlots,
  publishedArticles,
  collections,
  axes,
  angles,
  tags,
}: TaxonomyManagerClientProps) {
  const router = useRouter();
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] = useState<TaxonomyTabKey>("curator");

  // --- Tab 1: Frontpage Curator state ---
  const [slotMap, setSlotMap] = useState<
    Record<SlotKey, { article_id: string | null; collection_id: string | null }>
  >(() => {
    const map: Record<
      SlotKey,
      { article_id: string | null; collection_id: string | null }
    > = {
      hero: { article_id: null, collection_id: null },
      triad_1: { article_id: null, collection_id: null },
      triad_2: { article_id: null, collection_id: null },
      triad_3: { article_id: null, collection_id: null },
      featured_collection: { article_id: null, collection_id: null },
      featured_investigation: { article_id: null, collection_id: null },
    };
    for (const s of initialSlots) {
      map[s.slot_key] = {
        article_id: s.article_id,
        collection_id: s.collection_id,
      };
    }
    return map;
  });
  const [savingSlots, setSavingSlots] = useState(false);

  const publishedCollections = collections.filter(
    (c) => c.status === "published"
  );

  async function handleSaveSlots() {
    setSavingSlots(true);
    try {
      const payload = (Object.keys(slotMap) as SlotKey[]).map((key) => ({
        slot_key: key,
        article_id: slotMap[key].article_id,
        collection_id: slotMap[key].collection_id,
      }));
      const res = await updateFrontpageSlotsAction({ slots: payload });
      if (!res.ok) {
        pushToast({
          message: res.error ?? "تعذّر حفظ تنسيق الصفحة الأولى.",
          tone: "danger",
        });
        return;
      }
      pushToast({ message: "تم تحديث خانات الصفحة الأولى.", tone: "calm" });
      router.refresh();
    } finally {
      setSavingSlots(false);
    }
  }

  // --- Tab 2: Collections modal state ---
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [editingCollectionId, setEditingCollectionId] = useState<string | null>(
    null
  );
  const [colTitle, setColTitle] = useState("");
  const [colSlug, setColSlug] = useState("");
  const [colIntro, setColIntro] = useState("");
  const [colStatus, setColStatus] = useState<CollectionStatus>("draft");
  const [colCover, setColCover] = useState<MediaAssetRow | null>(null);
  const [colArticleIds, setColArticleIds] = useState<string[]>([]);
  const [addArticleSelection, setAddArticleSelection] = useState("");
  const [colPickerOpen, setColPickerOpen] = useState(false);
  const [savingCollection, setSavingCollection] = useState(false);

  function openNewCollectionModal() {
    setEditingCollectionId(null);
    setColTitle("");
    setColSlug("");
    setColIntro("");
    setColStatus("draft");
    setColCover(null);
    setColArticleIds([]);
    setAddArticleSelection("");
    setCollectionModalOpen(true);
  }

  function openEditCollectionModal(col: StudioCollectionItem) {
    setEditingCollectionId(col.id);
    setColTitle(col.title);
    setColSlug(col.slug);
    setColIntro(col.intro);
    setColStatus(col.status);
    setColCover(col.coverMedia);
    setColArticleIds(col.itemArticleIds);
    setAddArticleSelection("");
    setCollectionModalOpen(true);
  }

  function moveCollectionArticle(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= colArticleIds.length) return;
    const copy = [...colArticleIds];
    const [item] = copy.splice(idx, 1);
    if (!item) return;
    copy.splice(target, 0, item);
    setColArticleIds(copy);
  }

  async function handleSaveCollection() {
    setSavingCollection(true);
    try {
      const res = await upsertCollectionAction({
        id: editingCollectionId ?? undefined,
        title: colTitle,
        slug: colSlug,
        intro: colIntro,
        status: colStatus,
        cover_media_id: colCover?.id ?? null,
        itemArticleIds: colArticleIds,
      });
      if (!res.ok) {
        pushToast({
          message: res.error ?? "تعذّر حفظ بيانات الملف.",
          tone: "danger",
        });
        return;
      }
      setCollectionModalOpen(false);
      pushToast({ message: "تم حفظ الملف الصحفي بنجاح.", tone: "calm" });
      router.refresh();
    } finally {
      setSavingCollection(false);
    }
  }

  async function handleDeleteCollection(id: string) {
    const res = await deleteCollectionAction(id);
    if (!res.ok) {
      pushToast({
        message: res.error ?? "تعذّر حذف الملف.",
        tone: "danger",
      });
      return;
    }
    pushToast({ message: "تم حذف الملف.", tone: "calm" });
    router.refresh();
  }

  // --- Tab 3: Axes, Angles & Tags modals ---
  const [axisModalOpen, setAxisModalOpen] = useState(false);
  const [editingAxisId, setEditingAxisId] = useState<string | null>(null);
  const [axisName, setAxisName] = useState("");
  const [axisSlug, setAxisSlug] = useState("");
  const [axisDescription, setAxisDescription] = useState("");
  const [axisSortOrder, setAxisSortOrder] = useState(0);
  const [savingTaxonomy, setSavingTaxonomy] = useState(false);

  const [newAngleName, setNewAngleName] = useState("");
  const [newTagName, setNewTagName] = useState("");

  function openEditAxis(axis: StudioAxisFull) {
    setEditingAxisId(axis.id);
    setAxisName(axis.name);
    setAxisSlug(axis.slug);
    setAxisDescription(axis.description);
    setAxisSortOrder(axis.sort_order);
    setAxisModalOpen(true);
  }

  function openCreateAxis() {
    setEditingAxisId(null);
    setAxisName("");
    setAxisSlug("");
    setAxisDescription("");
    setAxisSortOrder(axes.length);
    setAxisModalOpen(true);
  }

  async function handleSaveAxis() {
    setSavingTaxonomy(true);
    try {
      const res = await saveAxisAction({
        id: editingAxisId ?? undefined,
        name: axisName,
        slug: axisSlug,
        description: axisDescription,
        sort_order: axisSortOrder,
      });
      if (!res.ok) {
        pushToast({ message: res.error ?? "تعذّر حفظ المحور.", tone: "danger" });
        return;
      }
      setAxisModalOpen(false);
      pushToast({ message: "تم حفظ بيانات المحور.", tone: "calm" });
      router.refresh();
    } finally {
      setSavingTaxonomy(false);
    }
  }

  async function handleAddAngle(e: React.FormEvent) {
    e.preventDefault();
    if (!newAngleName.trim()) return;
    setSavingTaxonomy(true);
    try {
      const res = await saveAngleAction({
        name: newAngleName,
        sort_order: angles.length,
      });
      if (!res.ok) {
        pushToast({ message: res.error ?? "تعذّر إضافة الزاوية.", tone: "danger" });
        return;
      }
      setNewAngleName("");
      pushToast({ message: "أُضيفت الزاوية الجديدة.", tone: "calm" });
      router.refresh();
    } finally {
      setSavingTaxonomy(false);
    }
  }

  async function handleAddTag(e: React.FormEvent) {
    e.preventDefault();
    if (!newTagName.trim()) return;
    setSavingTaxonomy(true);
    try {
      const res = await saveTagAction({ name: newTagName });
      if (!res.ok) {
        pushToast({ message: res.error ?? "تعذّر إضافة الوسم.", tone: "danger" });
        return;
      }
      setNewTagName("");
      pushToast({ message: "أُضيف الوسم الجديد.", tone: "calm" });
      router.refresh();
    } finally {
      setSavingTaxonomy(false);
    }
  }

  const articleLookup = new Map(publishedArticles.map((a) => [a.id, a]));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary">
          الصفحة الأولى والملفات والتصنيفات
        </h1>
        <p className="text-[length:var(--text-meta)] text-ink-secondary">
          إدارة خانات الواجهة الافتتاحية، تجميع الملفات الصحفية، وتحديث المحاور والزوايا والوسوم.
        </p>
      </div>

      {/* 3 Operate Tabs */}
      <div
        role="tablist"
        aria-label="أقسام تنسيق المنصة والتصنيفات"
        className="flex flex-wrap gap-2 border-b border-border-hairline pb-3"
      >
        <Button
          type="button"
          role="tab"
          aria-selected={activeTab === "curator"}
          variant={activeTab === "curator" ? "primary" : "secondary"}
          size="studio"
          onClick={() => setActiveTab("curator")}
          icon={<LayoutGrid size={15} strokeWidth={1.5} aria-hidden="true" />}
        >
          منسّق الصفحة الأولى
        </Button>

        <Button
          type="button"
          role="tab"
          aria-selected={activeTab === "collections"}
          variant={activeTab === "collections" ? "primary" : "secondary"}
          size="studio"
          onClick={() => setActiveTab("collections")}
          icon={<FolderPlus size={15} strokeWidth={1.5} aria-hidden="true" />}
        >
          الملفات ({collections.length})
        </Button>

        <Button
          type="button"
          role="tab"
          aria-selected={activeTab === "taxonomy"}
          variant={activeTab === "taxonomy" ? "primary" : "secondary"}
          size="studio"
          onClick={() => setActiveTab("taxonomy")}
          icon={<Tags size={15} strokeWidth={1.5} aria-hidden="true" />}
        >
          المحاور والزوايا والوسوم
        </Button>
      </div>

      {/* TAB 1: FRONTPAGE CURATOR */}
      {activeTab === "curator" ? (
        <section aria-label="منسق الصفحة الأولى" className="space-y-5">
          {publishedArticles.length === 0 ? (
            <StateNotice
              variant="empty"
              title="لا توجد مواد منشورة لتعيينها بعد"
              description="انشر مادة واحدة على الأقل من قسم المواد لتتمكّن من اختيارها في خانات الصفحة الأولى."
              actionLabel="الانتقال إلى المواد"
              actionHref="/studio/articles"
            />
          ) : null}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {SLOT_METADATA.map((slot) => {
              const current = slotMap[slot.key];
              const value =
                slot.kind === "collection"
                  ? current.collection_id ?? ""
                  : current.article_id ?? "";

              return (
                <div
                  key={slot.key}
                  className="space-y-3 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-4"
                >
                  <div className="space-y-1">
                    <h2 className="text-[length:var(--text-meta)] font-semibold text-ink-primary">
                      {slot.label}
                    </h2>
                    <p className="text-[length:var(--text-caption)] text-ink-secondary">
                      {slot.description}
                    </p>
                  </div>

                  <FormField
                    htmlFor={`slot-${slot.key}`}
                    label={
                      slot.kind === "collection"
                        ? "اختيار ملف منشور"
                        : "اختيار مادة منشورة"
                    }
                  >
                    <Select
                      id={`slot-${slot.key}`}
                      density="studio"
                      value={value}
                      onChange={(e) => {
                        const nextVal = e.target.value || null;
                        setSlotMap((prev) => ({
                          ...prev,
                          [slot.key]:
                            slot.kind === "collection"
                              ? { article_id: null, collection_id: nextVal }
                              : { article_id: nextVal, collection_id: null },
                        }));
                      }}
                    >
                      <option value="">غير معيّن (تلقائي حسب الأحدث)</option>
                      {slot.kind === "collection"
                        ? publishedCollections.map((col) => (
                            <option key={col.id} value={col.id}>
                              {col.title}
                            </option>
                          ))
                        : publishedArticles.map((art) => (
                            <option key={art.id} value={art.id}>
                              [{ARTICLE_TYPE_META[art.type].label}] {art.title}
                            </option>
                          ))}
                    </Select>
                  </FormField>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end">
            <Button
              type="button"
              variant="primary"
              size="studio"
              loading={savingSlots}
              onClick={handleSaveSlots}
              icon={<Save size={15} strokeWidth={1.75} aria-hidden="true" />}
            >
              حفظ تنسيق الصفحة الأولى
            </Button>
          </div>
        </section>
      ) : null}

      {/* TAB 2: COLLECTIONS */}
      {activeTab === "collections" ? (
        <section aria-label="إدارة الملفات الصحفية" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[length:var(--text-meta)] text-ink-secondary">
              تُجمع الملفات الخاصة مواد متعددة الزوايا حول قضية مركزية بترتيب قرائي مقصود.
            </p>
            <Button
              type="button"
              variant="primary"
              size="studio"
              onClick={openNewCollectionModal}
              icon={<Plus size={15} strokeWidth={1.75} aria-hidden="true" />}
            >
              إنشاء ملف جديد
            </Button>
          </div>

          {collections.length === 0 ? (
            <StateNotice
              variant="empty"
              title="لا ملفات صحفية منشأة بعد"
              description="أنشئ أول ملف لتجميع التحقيقات والمقالات المترابطة تحت عنوان جامع."
              actionLabel="إنشاء ملف جديد"
              onAction={openNewCollectionModal}
            />
          ) : (
            <div className="space-y-3">
              {collections.map((col) => (
                <div
                  key={col.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-[length:var(--text-h3)] font-semibold text-ink-primary">
                        {col.title}
                      </h2>
                      <Badge variant="status" status={col.status} />
                    </div>
                    <p className="text-[length:var(--text-caption)] text-ink-secondary">
                      {col.intro || "بدون مقدمة"} ·{" "}
                      <span className="[font-variant-numeric:tabular-nums]">
                        {col.itemArticleIds.length} مادة
                      </span>
                    </p>
                    <p className="text-[length:var(--text-caption)] text-ink-muted">
                      <bdi>/collections/{col.slug}</bdi>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="studio"
                      onClick={() => openEditCollectionModal(col)}
                      icon={
                        <Pencil size={14} strokeWidth={1.5} aria-hidden="true" />
                      }
                    >
                      تعديل
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="studio"
                      onClick={() => handleDeleteCollection(col.id)}
                      icon={
                        <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
                      }
                    >
                      حذف
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {/* TAB 3: AXES, ANGLES & TAGS */}
      {activeTab === "taxonomy" ? (
        <section aria-label="المحاور والزوايا والوسوم" className="space-y-6">
          {/* Axes */}
          <div className="space-y-3 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h2 className="text-[length:var(--text-h3)] font-semibold text-ink-primary">
                  المحاور الأساسية
                </h2>
                <p className="text-[length:var(--text-caption)] text-ink-secondary">
                  تمثّل البنية الموضوعية الثابتة لروابط (الجسم التحريري الرئيس).
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="studio"
                onClick={openCreateAxis}
                icon={<Plus size={14} strokeWidth={1.5} aria-hidden="true" />}
              >
                إضافة محور
              </Button>
            </div>

            <div className="divide-y divide-border-hairline">
              {axes.map((axis) => (
                <div
                  key={axis.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-ink-primary">
                        {axis.name}
                      </span>
                      <span className="text-[length:var(--text-caption)] text-ink-muted">
                        <bdi>{axis.slug}</bdi>
                      </span>
                    </div>
                    {axis.description ? (
                      <p className="text-[length:var(--text-caption)] text-ink-secondary">
                        {axis.description}
                      </p>
                    ) : null}
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="compact"
                    onClick={() => openEditAxis(axis)}
                    icon={<Pencil size={13} strokeWidth={1.5} aria-hidden="true" />}
                  >
                    تعديل
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* Angles */}
          <div className="space-y-4 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-5">
            <div className="space-y-0.5">
              <h2 className="text-[length:var(--text-h3)] font-semibold text-ink-primary">
                الزوايا الدلالية ({angles.length})
              </h2>
              <p className="text-[length:var(--text-caption)] text-ink-secondary">
                وسوم أفقية دقيقة لوصف أبعاد الظاهرة الرقمية (مثل التصميم الإقناعي، النوم، الطفولة).
              </p>
            </div>

            <form
              onSubmit={handleAddAngle}
              className="flex flex-wrap items-end gap-2"
            >
              <FormField
                htmlFor="new-angle-name"
                label="إضافة زاوية جديدة"
                className="min-w-[240px] flex-1"
              >
                <Input
                  id="new-angle-name"
                  density="studio"
                  value={newAngleName}
                  onChange={(e) => setNewAngleName(e.target.value)}
                  placeholder="مثال: الخصوصية والبيانات"
                />
              </FormField>
              <Button
                type="submit"
                variant="secondary"
                size="studio"
                loading={savingTaxonomy}
                disabled={newAngleName.trim().length < 2}
              >
                إضافة زاوية
              </Button>
            </form>

            <div className="flex flex-wrap gap-2">
              {angles.map((angle) => (
                <div
                  key={angle.id}
                  className="inline-flex items-center gap-2 rounded-[var(--radius-pill)] border border-border-hairline bg-surface-subtle px-3 py-1.5 text-[length:var(--text-caption)] text-ink-primary"
                >
                  <span>{angle.name}</span>
                  <button
                    type="button"
                    aria-label={`حذف زاوية ${angle.name}`}
                    onClick={async () => {
                      const res = await deleteAngleAction(angle.id);
                      if (!res.ok) {
                        pushToast({
                          message: res.error ?? "تعذّر حذف الزاوية.",
                          tone: "danger",
                        });
                        return;
                      }
                      pushToast({ message: "تم حذف الزاوية.", tone: "calm" });
                      router.refresh();
                    }}
                    className="text-ink-muted hover:text-status-danger"
                  >
                    <Trash2 size={13} strokeWidth={1.5} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Tags */}
          <div className="space-y-4 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-5">
            <div className="space-y-0.5">
              <h2 className="text-[length:var(--text-h3)] font-semibold text-ink-primary">
                الوسوم المفتوحة ({tags.length})
              </h2>
              <p className="text-[length:var(--text-caption)] text-ink-secondary">
                كلمات مفتاحية مرنة تُربط بالمواد عبر المحرر أو تُنظّم هنا.
              </p>
            </div>

            <form
              onSubmit={handleAddTag}
              className="flex flex-wrap items-end gap-2"
            >
              <FormField
                htmlFor="new-tag-name"
                label="إضافة وسم جديد"
                className="min-w-[240px] flex-1"
              >
                <Input
                  id="new-tag-name"
                  density="studio"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  placeholder="مثال: منصات الفيديو القصير"
                />
              </FormField>
              <Button
                type="submit"
                variant="secondary"
                size="studio"
                loading={savingTaxonomy}
                disabled={newTagName.trim().length < 2}
              >
                إضافة وسم
              </Button>
            </form>

            {tags.length === 0 ? (
              <p className="text-[length:var(--text-caption)] text-ink-muted">
                لا توجد وسوم محفوظة حتى الآن.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <div
                    key={tag.id}
                    className="inline-flex items-center gap-2 rounded-[var(--radius-pill)] border border-border-hairline bg-surface-subtle px-3 py-1.5 text-[length:var(--text-caption)] text-ink-primary"
                  >
                    <span>{tag.name}</span>
                    <button
                      type="button"
                      aria-label={`حذف وسم ${tag.name}`}
                      onClick={async () => {
                        const res = await deleteTagAction(tag.id);
                        if (!res.ok) {
                          pushToast({
                            message: res.error ?? "تعذّر حذف الوسم.",
                            tone: "danger",
                          });
                          return;
                        }
                        pushToast({ message: "تم حذف الوسم.", tone: "calm" });
                        router.refresh();
                      }}
                      className="text-ink-muted hover:text-status-danger"
                    >
                      <Trash2 size={13} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      ) : null}

      {/* Modal: Create/Edit Collection */}
      <Modal
        open={collectionModalOpen}
        onOpenChange={setCollectionModalOpen}
        title={editingCollectionId ? "تعديل ملف صحفي" : "إنشاء ملف صحفي جديد"}
        description="الملفات تجمع تحقيقات ومقالات منشورة حول محور واحد بترتيب مدروس."
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="studio"
              onClick={() => setCollectionModalOpen(false)}
            >
              إلغاء
            </Button>
            <Button
              type="button"
              variant="primary"
              size="studio"
              loading={savingCollection}
              disabled={colTitle.trim().length < 3}
              onClick={handleSaveCollection}
            >
              حفظ الملف
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField htmlFor="col-title-input" label="عنوان الملف">
              <Input
                id="col-title-input"
                density="studio"
                value={colTitle}
                onChange={(e) => setColTitle(e.target.value)}
                placeholder="مثال: اقتصاد الانتباه وتصميم العادات"
              />
            </FormField>

            <FormField htmlFor="col-status-select" label="الحالة">
              <Select
                id="col-status-select"
                density="studio"
                value={colStatus}
                onChange={(e) =>
                  setColStatus(e.target.value as CollectionStatus)
                }
              >
                <option value="draft">مسودة</option>
                <option value="published">منشور</option>
                <option value="archived">مؤرشف</option>
              </Select>
            </FormField>
          </div>

          <div className="flex items-end gap-2">
            <FormField
              htmlFor="col-slug-input"
              label="الرابط الدائم (Slug)"
              className="flex-1"
            >
              <Input
                id="col-slug-input"
                density="studio"
                value={colSlug}
                onChange={(e) => setColSlug(e.target.value)}
              />
            </FormField>
            <Button
              type="button"
              variant="secondary"
              size="studio"
              onClick={() => setColSlug(generateEditorialSlug(colTitle))}
            >
              توليد
            </Button>
          </div>

          <FormField htmlFor="col-intro-textarea" label="المقدمة التوضيحية">
            <Textarea
              id="col-intro-textarea"
              density="studio"
              rows={3}
              value={colIntro}
              onChange={(e) => setColIntro(e.target.value)}
              placeholder="مقدمة موجزة تشرح زاوية الملف وسبب جمعه..."
            />
          </FormField>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-border-hairline bg-surface-subtle p-3">
            <div className="text-[length:var(--text-caption)]">
              <p className="font-medium text-ink-primary">صورة غلاف الملف</p>
              <p className="text-ink-secondary">
                {colCover ? colCover.alt_text : "لم تُحدّد صورة غلاف بعد"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="compact"
                onClick={() => setColPickerOpen(true)}
                icon={
                  <ImageIcon size={14} strokeWidth={1.5} aria-hidden="true" />
                }
              >
                {colCover ? "تغيير الصورة" : "اختيار صورة"}
              </Button>
              {colCover ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="compact"
                  onClick={() => setColCover(null)}
                >
                  إزالة
                </Button>
              ) : null}
            </div>
          </div>

          {/* Ordered collection articles */}
          <div className="space-y-2 border-t border-border-hairline pt-3">
            <div className="flex flex-wrap items-end gap-2">
              <FormField
                htmlFor="add-col-article"
                label="إضافة مادة منشورة إلى الملف"
                className="flex-1"
              >
                <Select
                  id="add-col-article"
                  density="studio"
                  value={addArticleSelection}
                  onChange={(e) => setAddArticleSelection(e.target.value)}
                >
                  <option value="">اختر مادة لإضافتها...</option>
                  {publishedArticles
                    .filter((a) => !colArticleIds.includes(a.id))
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                </Select>
              </FormField>
              <Button
                type="button"
                variant="secondary"
                size="studio"
                disabled={!addArticleSelection}
                onClick={() => {
                  if (!addArticleSelection) return;
                  setColArticleIds((prev) => [...prev, addArticleSelection]);
                  setAddArticleSelection("");
                }}
              >
                إضافة
              </Button>
            </div>

            {colArticleIds.length > 0 ? (
              <ul className="space-y-1.5">
                {colArticleIds.map((artId, idx) => {
                  const found = articleLookup.get(artId);
                  return (
                    <li
                      key={artId}
                      className="flex items-center justify-between gap-2 rounded-[var(--radius-control)] border border-border-hairline px-3 py-2 text-[length:var(--text-caption)]"
                    >
                      <span className="text-ink-primary">
                        {found ? found.title : artId}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="تحريك لأعلى"
                          disabled={idx === 0}
                          onClick={() => moveCollectionArticle(idx, -1)}
                          className="rounded p-1 text-ink-secondary hover:text-ink-primary disabled:opacity-40"
                        >
                          <ArrowUp size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label="تحريك لأسفل"
                          disabled={idx === colArticleIds.length - 1}
                          onClick={() => moveCollectionArticle(idx, 1)}
                          className="rounded p-1 text-ink-secondary hover:text-ink-primary disabled:opacity-40"
                        >
                          <ArrowDown size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label="إزالة من الملف"
                          onClick={() =>
                            setColArticleIds((prev) =>
                              prev.filter((id) => id !== artId)
                            )
                          }
                          className="rounded p-1 text-ink-muted hover:text-status-danger"
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        </div>
      </Modal>

      <MediaPickerModal
        open={colPickerOpen}
        onOpenChange={setColPickerOpen}
        selectedMediaId={colCover?.id ?? null}
        title="اختيار صورة غلاف الملف"
        onSelect={({ asset }) => setColCover(asset)}
      />

      {/* Modal: Axis Create/Edit */}
      <Modal
        open={axisModalOpen}
        onOpenChange={setAxisModalOpen}
        title={editingAxisId ? "تعديل محور أساسي" : "إضافة محور جديد"}
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="studio"
              onClick={() => setAxisModalOpen(false)}
            >
              إلغاء
            </Button>
            <Button
              type="button"
              variant="primary"
              size="studio"
              loading={savingTaxonomy}
              disabled={axisName.trim().length < 2}
              onClick={handleSaveAxis}
            >
              حفظ المحور
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <FormField htmlFor="axis-name-input" label="اسم المحور">
            <Input
              id="axis-name-input"
              density="studio"
              value={axisName}
              onChange={(e) => setAxisName(e.target.value)}
            />
          </FormField>
          <FormField htmlFor="axis-slug-input" label="الرابط الدائم (Slug)">
            <Input
              id="axis-slug-input"
              density="studio"
              value={axisSlug}
              onChange={(e) => setAxisSlug(e.target.value)}
            />
          </FormField>
          <FormField htmlFor="axis-desc-input" label="الوصف التعريفي">
            <Textarea
              id="axis-desc-input"
              density="studio"
              rows={3}
              value={axisDescription}
              onChange={(e) => setAxisDescription(e.target.value)}
            />
          </FormField>
          <FormField htmlFor="axis-sort-input" label="ترتيب العرض">
            <Input
              id="axis-sort-input"
              type="number"
              density="studio"
              value={String(axisSortOrder)}
              onChange={(e) =>
                setAxisSortOrder(Number.parseInt(e.target.value || "0", 10) || 0)
              }
            />
          </FormField>
        </div>
      </Modal>
    </div>
  );
}
