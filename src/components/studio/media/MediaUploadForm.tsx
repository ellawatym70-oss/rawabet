"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import { AlertCircle, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import {
  ALLOWED_MEDIA_MIME_TYPES,
  validateMediaFile,
  validateMediaUpload,
} from "@/lib/editorial/helpers";
import type { MediaAssetRow } from "@/lib/editorial/types";
import { FocalPointPicker } from "./FocalPointPicker";

export interface UploadedMediaResult {
  asset: MediaAssetRow;
  publicUrl: string;
}

export interface MediaUploadFormProps {
  onSuccess: (result: UploadedMediaResult) => void;
  submitLabel?: string;
}

function measureImageFile(
  file: File
): Promise<{ width: number | null; height: number | null }> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth > 0 ? img.naturalWidth : null,
        height: img.naturalHeight > 0 ? img.naturalHeight : null,
      });
      URL.revokeObjectURL(objectUrl);
    };
    img.onerror = () => {
      resolve({ width: null, height: null });
      URL.revokeObjectURL(objectUrl);
    };
    img.src = objectUrl;
  });
}

export function MediaUploadForm({
  onSuccess,
  submitLabel = "رفع وحفظ الصورة",
}: MediaUploadFormProps) {
  const fileInputId = useId();
  const altId = useId();
  const captionId = useId();
  const creditId = useId();
  const licenseId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<{
    width: number | null;
    height: number | null;
  }>({ width: null, height: null });
  const [altText, setAltText] = useState("");
  const [caption, setCaption] = useState("");
  const [credit, setCredit] = useState("");
  const [license, setLicense] = useState("");
  const [focalX, setFocalX] = useState(0.5);
  const [focalY, setFocalY] = useState(0.5);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [altError, setAltError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  async function acceptFile(file: File | null) {
    setErrorMessage(null);
    if (!file) return;

    const fallbackMime =
      !file.type && /\.(mp4|mov|webm|mkv|avi|m4v)$/i.test(file.name)
        ? "video/mp4"
        : file.type;

    const preCheck = validateMediaFile({
      mimeType: fallbackMime,
      sizeBytes: file.size,
    });

    if (!preCheck.valid) {
      setSelectedFile(null);
      setPreviewUrl(null);
      setDimensions({ width: null, height: null });
      setErrorMessage(preCheck.error);
      return;
    }

    const nextPreview = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(nextPreview);
    setFocalX(0.5);
    setFocalY(0.5);

    const measured = await measureImageFile(file);
    setDimensions(measured);
  }

  function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    void acceptFile(file);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0] ?? null;
    void acceptFile(file);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setAltError(null);

    if (!selectedFile) {
      setErrorMessage("اختر ملف صورة قبل الحفظ.");
      return;
    }

    const fullCheck = validateMediaUpload({
      mimeType: selectedFile.type,
      sizeBytes: selectedFile.size,
      altText,
      caption,
      credit,
      license,
    });

    if (!fullCheck.valid) {
      if (fullCheck.code === "MISSING_ALT_TEXT") {
        setAltError(fullCheck.error);
      } else {
        setErrorMessage(fullCheck.error);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("altText", altText.trim());
      formData.append("caption", caption.trim());
      formData.append("credit", credit.trim());
      formData.append("license", license.trim());
      formData.append("focalX", String(focalX));
      formData.append("focalY", String(focalY));
      if (dimensions.width) formData.append("width", String(dimensions.width));
      if (dimensions.height) formData.append("height", String(dimensions.height));

      const response = await fetch("/api/studio/media/upload", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json()) as {
        asset?: MediaAssetRow;
        publicUrl?: string;
        error?: string;
      };

      if (!response.ok || !data.asset || !data.publicUrl) {
        setErrorMessage(
          data.error ?? "تعذّر رفع الصورة إلى التخزين. حاول مرة أخرى."
        );
        return;
      }

      setSelectedFile(null);
      setPreviewUrl(null);
      setDimensions({ width: null, height: null });
      setAltText("");
      setCaption("");
      setCredit("");
      setLicense("");
      setFocalX(0.5);
      setFocalY(0.5);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      onSuccess({ asset: data.asset, publicUrl: data.publicUrl });
    } catch {
      setErrorMessage("تعذّر الاتصال بالخادم أثناء الرفع. تحقق من الاتصال وحاول مجدداً.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center gap-3 rounded-[var(--radius-container)] border border-dashed p-6 text-center transition-colors duration-[var(--motion-fast)] ${
          isDragging
            ? "border-accent-primary bg-surface-subtle"
            : "border-border-control bg-surface-elevated"
        }`}
      >
        <Upload
          size={22}
          strokeWidth={1.5}
          className="text-ink-muted"
          aria-hidden="true"
        />

        <div className="space-y-1">
          <p className="text-[length:var(--text-meta)] font-medium text-ink-primary">
            اسحب صورة وأفلتها هنا، أو اختر ملفاً من جهازك
          </p>
          <p className="text-[length:var(--text-caption)] text-ink-secondary">
            الصور فقط (<bdi>JPEG / PNG / WebP / AVIF</bdi>) بحد أقصى 5 ميجابايت.
            الفيديوهات تُضاف عبر رابط يوتيوب داخل المحرر.
          </p>
        </div>

        <input
          ref={fileInputRef}
          id={fileInputId}
          type="file"
          accept={ALLOWED_MEDIA_MIME_TYPES.join(",")}
          onChange={handleFileInputChange}
          className="sr-only"
        />

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            type="button"
            variant="secondary"
            size="studio"
            onClick={() => fileInputRef.current?.click()}
          >
            اختيار صورة
          </Button>

          {selectedFile ? (
            <span className="text-[length:var(--text-caption)] text-ink-secondary">
              <bdi>{selectedFile.name}</bdi>
              {dimensions.width && dimensions.height ? (
                <span dir="ltr" className="ms-2 text-ink-muted [font-variant-numeric:tabular-nums]">
                  ({dimensions.width}×{dimensions.height})
                </span>
              ) : null}
            </span>
          ) : null}
        </div>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[var(--radius-callout)] border border-status-danger bg-surface-elevated px-4 py-3 text-[length:var(--text-meta)] text-status-danger"
        >
          <AlertCircle size={18} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {previewUrl ? (
        <FocalPointPicker
          src={previewUrl}
          alt={altText || selectedFile?.name || "معاينة الصورة"}
          focalX={focalX}
          focalY={focalY}
          onChange={(x, y) => {
            setFocalX(x);
            setFocalY(y);
          }}
        />
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <FormField
          htmlFor={altId}
          label="الوصف البديل (Alt Text)"
          required
          hint="يُستخدم لقارئات الشاشة وعند تعذّر تحميل الصورة."
          error={altError ?? undefined}
          className="md:col-span-2"
        >
          <Input
            id={altId}
            required
            aria-describedby={altError ? `${altId}-hint ${altId}-error` : `${altId}-hint`}
            density="studio"
            value={altText}
            hasError={Boolean(altError)}
            onChange={(e) => {
              setAltText(e.target.value);
              if (altError && e.target.value.trim().length > 0) {
                setAltError(null);
              }
            }}
            placeholder="صف ما يظهر في الصورة بدقة وهدوء"
          />
        </FormField>

        <FormField
          htmlFor={captionId}
          label="التعليق أسفل الصورة"
          required
          className="md:col-span-2"
        >
          <Input
            id={captionId}
            required
            density="studio"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="سياق الصورة أو مكان التقاطها"
          />
        </FormField>

        <FormField htmlFor={creditId} label="المصدر / المصوّر" required>
          <Input
            id={creditId}
            required
            density="studio"
            value={credit}
            onChange={(e) => setCredit(e.target.value)}
            placeholder="مثال: أرشيف روابط"
          />
        </FormField>

        <FormField htmlFor={licenseId} label="الترخيص" required>
          <Input
            id={licenseId}
            required
            density="studio"
            value={license}
            onChange={(e) => setLicense(e.target.value)}
            placeholder="مثال: CC BY-NC 4.0 أو ملكية خاصة"
          />
        </FormField>
      </div>

      <div className="flex justify-end">
        <Button
          type="submit"
          variant="primary"
          size="studio"
          loading={isSubmitting}
          disabled={!selectedFile}
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
