"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Check, Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { StateNotice } from "@/components/ui/StateNotice";
import { getMediaPublicUrl } from "@/lib/editorial/media-url";
import type { MediaAssetRow } from "@/lib/editorial/types";
import { MediaUploadForm } from "./media/MediaUploadForm";

export interface SelectedMediaPayload {
  asset: MediaAssetRow;
  publicUrl: string;
}

export interface MediaPickerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (selected: SelectedMediaPayload) => void;
  selectedMediaId?: string | null;
  title?: string;
}

export function MediaPickerModal({
  open,
  onOpenChange,
  onSelect,
  selectedMediaId,
  title = "اختيار صورة من مكتبة الوسائط",
}: MediaPickerModalProps) {
  const [activeTab, setActiveTab] = useState<"library" | "upload">("library");
  const [query, setQuery] = useState("");
  const [assets, setAssets] = useState<MediaAssetRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || activeTab !== "library") return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await fetch(
          `/api/studio/media?q=${encodeURIComponent(query.trim())}&limit=48`,
          { signal: controller.signal }
        );
        const data = (await res.json()) as {
          assets?: MediaAssetRow[];
          error?: string;
        };
        if (!res.ok) {
          setLoadError(data.error ?? "تعذّر تحميل مكتبة الوسائط.");
          return;
        }
        setAssets(data.assets ?? []);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setLoadError("تعذّر الاتصال بمكتبة الوسائط.");
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [open, activeTab, query]);

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description="اختر صورة موثّقة بوصف بديل أو ارفع صورة جديدة دون مغادرة المسودة."
      size="lg"
    >
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="مصدر الصورة"
          className="flex gap-2 border-b border-border-hairline pb-3"
        >
          <Button
            type="button"
            role="tab"
            aria-selected={activeTab === "library"}
            variant={activeTab === "library" ? "primary" : "secondary"}
            size="studio"
            onClick={() => setActiveTab("library")}
          >
            اختيار من المكتبة
          </Button>
          <Button
            type="button"
            role="tab"
            aria-selected={activeTab === "upload"}
            variant={activeTab === "upload" ? "primary" : "secondary"}
            size="studio"
            onClick={() => setActiveTab("upload")}
          >
            رفع صورة جديدة
          </Button>
        </div>

        {activeTab === "library" ? (
          <div className="space-y-4">
            <div className="relative">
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

            {loadError ? (
              <StateNotice
                variant="error"
                title="تعذّر تحميل الصور"
                description={loadError}
              />
            ) : loading ? (
              <div className="py-10 text-center text-[length:var(--text-meta)] text-ink-muted">
                جاري تحميل الصور…
              </div>
            ) : assets.length === 0 ? (
              <StateNotice
                variant="empty"
                title="لا توجد صور مطابقة"
                description="جرّب كلمة بحث أخرى أو ارفع صورة جديدة من التبويب المجاور."
                actionLabel="رفع صورة جديدة"
                onAction={() => setActiveTab("upload")}
              />
            ) : (
              <div className="grid max-h-[50dvh] grid-cols-1 gap-3 overflow-y-auto pe-1 sm:grid-cols-2 lg:grid-cols-3">
                {assets.map((asset) => {
                  const publicUrl = getMediaPublicUrl(asset.storage_path);
                  const isSelected = selectedMediaId === asset.id;

                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => {
                        onSelect({ asset, publicUrl });
                        onOpenChange(false);
                      }}
                      className={`group flex flex-col overflow-hidden rounded-[var(--radius-callout)] border text-start transition-colors duration-[var(--motion-fast)] ${
                        isSelected
                          ? "border-accent-primary bg-surface-subtle"
                          : "border-border-hairline bg-surface-canvas hover:border-border-control hover:bg-surface-subtle"
                      }`}
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-subtle">
                        <Image
                          src={publicUrl}
                          alt={asset.alt_text}
                          fill
                          sizes="(max-width: 768px) 90vw, 240px"
                          className="object-cover"
                          style={{
                            objectPosition: `${Math.round(asset.focal_x * 100)}% ${Math.round(asset.focal_y * 100)}%`,
                          }}
                        />
                        {isSelected ? (
                          <span className="absolute end-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded-[var(--radius-pill)] bg-accent-primary text-ink-on-accent">
                            <Check size={14} strokeWidth={2} aria-hidden="true" />
                          </span>
                        ) : null}
                      </div>

                      <div className="space-y-1 p-3">
                        <p className="line-clamp-2 text-[length:var(--text-caption)] font-medium text-ink-primary">
                          {asset.alt_text}
                        </p>
                        <p className="truncate text-[length:var(--text-caption)] text-ink-muted">
                          {asset.credit || "بدون مصدر"}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <MediaUploadForm
            submitLabel="رفع واختيار الصورة"
            onSuccess={(uploaded) => {
              onSelect(uploaded);
              onOpenChange(false);
            }}
          />
        )}
      </div>
    </Modal>
  );
}
