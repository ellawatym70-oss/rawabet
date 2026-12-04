"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { Pencil, Plus, Search, Trash2, X } from "lucide-react";
import {
  deleteMediaAssetAction,
  updateMediaMetadataAction,
} from "@/app/studio/media/actions";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { StateNotice } from "@/components/ui/StateNotice";
import { useToast } from "@/components/ui/Toast";
import { canDeleteMedia, canEditMedia, type EditorialProfile } from "@/lib/auth/rbac";
import { getMediaPublicUrl } from "@/lib/editorial/media-url";
import type { MediaAssetRow } from "@/lib/editorial/types";
import { FocalPointPicker } from "./FocalPointPicker";
import { MediaUploadForm } from "./MediaUploadForm";

interface MediaLibraryClientProps {
  initialAssets: MediaAssetRow[];
  profile: EditorialProfile;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MediaLibraryClient({
  initialAssets,
  profile,
}: MediaLibraryClientProps) {
  const { pushToast } = useToast();
  const [assets, setAssets] = useState<MediaAssetRow[]>(initialAssets);
  const [query, setQuery] = useState("");
  const [uploadExpanded, setUploadExpanded] = useState(initialAssets.length === 0);

  // Edit modal state
  const [editingAsset, setEditingAsset] = useState<MediaAssetRow | null>(null);
  const [editAlt, setEditAlt] = useState("");
  const [editCaption, setEditCaption] = useState("");
  const [editCredit, setEditCredit] = useState("");
  const [editLicense, setEditLicense] = useState("");
  const [editFocalX, setEditFocalX] = useState(0.5);
  const [editFocalY, setEditFocalY] = useState(0.5);
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete modal state
  const [deletingAsset, setDeletingAsset] = useState<MediaAssetRow | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredAssets = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return assets;
    return assets.filter((item) => {
      return (
        item.alt_text.toLowerCase().includes(q) ||
        item.caption.toLowerCase().includes(q) ||
        item.credit.toLowerCase().includes(q) ||
        item.storage_path.toLowerCase().includes(q)
      );
    });
  }, [assets, query]);

  function openEditModal(asset: MediaAssetRow) {
    setEditingAsset(asset);
    setEditAlt(asset.alt_text);
    setEditCaption(asset.caption);
    setEditCredit(asset.credit);
    setEditLicense(asset.license);
    setEditFocalX(asset.focal_x);
    setEditFocalY(asset.focal_y);
    setEditError(null);
  }

  async function handleSaveEdit() {
    if (!editingAsset) return;
    if (!editAlt.trim()) {
      setEditError("الوصف البديل (Alt Text) إلزامي قبل حفظ التعديلات.");
      return;
    }

    setSavingEdit(true);
    setEditError(null);
    const result = await updateMediaMetadataAction({
      id: editingAsset.id,
      alt_text: editAlt.trim(),
      caption: editCaption.trim(),
      credit: editCredit.trim(),
      license: editLicense.trim(),
      focal_x: editFocalX,
      focal_y: editFocalY,
    });
    setSavingEdit(false);

    if (!result.ok || !result.data) {
      setEditError(result.error ?? "تعذّر حفظ التعديلات.");
      return;
    }

    const updated = result.data as MediaAssetRow;
    setAssets((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    setEditingAsset(null);
    pushToast({ message: "تم حفظ بيانات الصورة.", tone: "calm" });
  }

  async function handleConfirmDelete() {
    if (!deletingAsset) return;
    setDeleting(true);
    setDeleteError(null);
    const result = await deleteMediaAssetAction(deletingAsset.id);
    setDeleting(false);

    if (!result.ok) {
      setDeleteError(result.error ?? "تعذّر حذف الصورة.");
      return;
    }

    setAssets((prev) => prev.filter((item) => item.id !== deletingAsset.id));
    setDeletingAsset(null);
    pushToast({ message: "تم حذف الصورة من المكتبة.", tone: "calm" });
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary">
            مكتبة الوسائط
          </h1>
          <p className="text-[length:var(--text-meta)] text-ink-secondary">
            إدارة الصور التحريرية وتوثيق الوصف البديل وحقوق النشر ونقطة التركيز.
          </p>
        </div>

        <Button
          type="button"
          variant={uploadExpanded ? "secondary" : "primary"}
          size="studio"
          icon={
            uploadExpanded ? (
              <X size={16} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
            )
          }
          onClick={() => setUploadExpanded((prev) => !prev)}
        >
          {uploadExpanded ? "إخفاء نموذج الرفع" : "رفع صورة جديدة"}
        </Button>
      </div>

      {/* Upload Section */}
      {uploadExpanded ? (
        <section
          aria-label="رفع صورة جديدة"
          className="rounded-[var(--radius-container)] border border-border-hairline bg-surface-subtle p-5 md:p-6"
        >
          <MediaUploadForm
            onSuccess={({ asset }) => {
              setAssets((prev) => [asset, ...prev]);
              setUploadExpanded(false);
              pushToast({ message: "تم رفع الصورة وحفظها.", tone: "calm" });
            }}
          />
        </section>
      ) : null}

      {/* Search & Asset Count */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-md">
          <Search
            size={16}
            strokeWidth={1.5}
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink-muted"
          />
          <Input
            density="studio"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="بحث بالوصف البديل أو التعليق أو المصدر"
            aria-label="بحث في مكتبة الوسائط"
            className="ps-9"
          />
        </div>

        <p className="text-[length:var(--text-caption)] font-medium text-ink-secondary [font-variant-numeric:tabular-nums]">
          {filteredAssets.length} صورة
        </p>
      </div>

      {/* Assets Grid */}
      {filteredAssets.length === 0 ? (
        <StateNotice
          variant="empty"
          title={assets.length === 0 ? "مكتبة الوسائط فارغة" : "لا صور مطابقة للبحث"}
          description={
            assets.length === 0
              ? "ارفع أول صورة تحريرية مع الوصف البديل وحقوق النشر لاستخدامها في المواد."
              : "جرّب تغيير عبارة البحث أو أضف صورة جديدة."
          }
          actionLabel={uploadExpanded ? undefined : "رفع صورة جديدة"}
          onAction={uploadExpanded ? undefined : () => setUploadExpanded(true)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredAssets.map((asset) => {
            const publicUrl = getMediaPublicUrl(asset.storage_path);
            const editable = canEditMedia(profile, asset.uploaded_by);
            const deletable = canDeleteMedia(profile, asset.uploaded_by);

            return (
              <article
                key={asset.id}
                className="flex flex-col overflow-hidden rounded-[var(--radius-callout)] border border-border-hairline bg-surface-elevated"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-border-hairline bg-surface-subtle">
                  <Image
                    src={publicUrl}
                    alt={asset.alt_text}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover"
                    style={{
                      objectPosition: `${Math.round(asset.focal_x * 100)}% ${Math.round(asset.focal_y * 100)}%`,
                    }}
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                  <div className="space-y-1.5">
                    <p className="line-clamp-2 text-[length:var(--text-meta)] font-medium text-ink-primary">
                      {asset.alt_text}
                    </p>
                    {asset.caption ? (
                      <p className="line-clamp-2 text-[length:var(--text-caption)] text-ink-secondary">
                        {asset.caption}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[length:var(--text-caption)] text-ink-muted [font-variant-numeric:tabular-nums]">
                      <span>{formatFileSize(asset.size_bytes)}</span>
                      {asset.width && asset.height ? (
                        <span dir="ltr">
                          {asset.width}×{asset.height}
                        </span>
                      ) : null}
                      {asset.credit ? <span>المصدر: {asset.credit}</span> : null}
                    </div>
                  </div>

                  {editable || deletable ? (
                    <div className="flex items-center justify-end gap-2 border-t border-border-hairline pt-3">
                      {editable ? (
                        <Button
                          type="button"
                          variant="secondary"
                          size="compact"
                          icon={<Pencil size={14} strokeWidth={1.5} aria-hidden="true" />}
                          onClick={() => openEditModal(asset)}
                        >
                          تعديل
                        </Button>
                      ) : null}

                      {deletable ? (
                        <Button
                          type="button"
                          variant="danger"
                          size="compact"
                          icon={<Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />}
                          onClick={() => {
                            setDeletingAsset(asset);
                            setDeleteError(null);
                          }}
                        >
                          حذف
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Edit Metadata Modal */}
      <Modal
        open={Boolean(editingAsset)}
        onOpenChange={(open) => {
          if (!open) setEditingAsset(null);
        }}
        title="تعديل بيانات الصورة"
        description="حدّث الوصف البديل والتعليق ونقطة التركيز البصري."
        size="lg"
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="studio"
              onClick={() => setEditingAsset(null)}
            >
              إلغاء
            </Button>
            <Button
              type="button"
              variant="primary"
              size="studio"
              loading={savingEdit}
              onClick={() => void handleSaveEdit()}
            >
              حفظ التعديلات
            </Button>
          </>
        }
      >
        {editingAsset ? (
          <div className="space-y-5">
            <FocalPointPicker
              src={getMediaPublicUrl(editingAsset.storage_path)}
              alt={editAlt || editingAsset.alt_text}
              focalX={editFocalX}
              focalY={editFocalY}
              onChange={(x, y) => {
                setEditFocalX(x);
                setEditFocalY(y);
              }}
            />

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField
                htmlFor="edit-media-alt"
                label="الوصف البديل (Alt Text)"
                required
                error={editError ?? undefined}
                className="md:col-span-2"
              >
                <Input
                  id="edit-media-alt"
                  required
                  density="studio"
                  value={editAlt}
                  hasError={Boolean(editError)}
                  onChange={(e) => {
                    setEditAlt(e.target.value);
                    if (editError && e.target.value.trim()) {
                      setEditError(null);
                    }
                  }}
                />
              </FormField>

              <FormField
                htmlFor="edit-media-caption"
                label="التعليق أسفل الصورة"
                required
                className="md:col-span-2"
              >
                <Input
                  id="edit-media-caption"
                  required
                  density="studio"
                  value={editCaption}
                  onChange={(e) => setEditCaption(e.target.value)}
                />
              </FormField>

              <FormField htmlFor="edit-media-credit" label="المصدر / المصوّر" required>
                <Input
                  id="edit-media-credit"
                  required
                  density="studio"
                  value={editCredit}
                  onChange={(e) => setEditCredit(e.target.value)}
                />
              </FormField>

              <FormField htmlFor="edit-media-license" label="الترخيص" required>
                <Input
                  id="edit-media-license"
                  required
                  density="studio"
                  value={editLicense}
                  onChange={(e) => setEditLicense(e.target.value)}
                />
              </FormField>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deletingAsset)}
        onOpenChange={(open) => {
          if (!open) setDeletingAsset(null);
        }}
        title="تأكيد حذف الصورة"
        description="سيُحذف ملف الصورة نهائياً من مكتبة الوسائط والتخزين السحابي إذا لم يكن مرتبطاً بمادة."
        size="sm"
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="studio"
              onClick={() => setDeletingAsset(null)}
            >
              إلغاء
            </Button>
            <Button
              type="button"
              variant="danger"
              destructiveConfirm
              size="studio"
              loading={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              حذف نهائياً
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {deletingAsset ? (
            <p className="text-[length:var(--text-meta)] text-ink-primary">
              الصورة المحددة: <span className="font-semibold">{deletingAsset.alt_text}</span>
            </p>
          ) : null}

          {deleteError ? (
            <p
              role="alert"
              className="rounded-[var(--radius-callout)] border border-status-danger bg-surface-subtle px-3.5 py-2.5 text-[length:var(--text-meta)] text-status-danger"
            >
              {deleteError}
            </p>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
