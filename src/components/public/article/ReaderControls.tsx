"use client";

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type FocusEvent } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Copy, Maximize2, Minimize2, Share2, Type } from "lucide-react";
import { BookmarkButton } from "@/components/public/BookmarkButton";
import type { EditorialArticleType } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import { articleShareUrl, buildArticleShareLinks } from "@/lib/public/reader-share";

export type ReaderFontScale = "normal" | "large" | "xlarge";

const FONT_SCALE_KEY = "rawabet-reader-font-size";
const FONT_SCALE_EVENT = "rawabet-reader-font-size-change";
const toolbarControlClass =
  "inline-flex min-h-[var(--control-height-public)] min-w-[var(--control-height-public)] items-center justify-center gap-[var(--space-1)] rounded-[var(--radius-control)] px-[var(--space-2)] text-[length:var(--text-caption)] font-medium text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:bg-surface-subtle hover:text-ink-primary";
const panelClass =
  "absolute top-full z-20 mt-[var(--space-1)] rounded-[var(--radius-control)] border border-border-control bg-surface-elevated p-[var(--space-1)] shadow-[var(--shadow-floating)]";
const panelActionClass =
  "flex min-h-[var(--control-height-public)] items-center gap-[var(--space-2)] rounded-[var(--radius-control)] px-[var(--space-2)] text-start text-[length:var(--text-caption)] font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary";

const SCALE_LABELS: Record<ReaderFontScale, string> = {
  normal: "عادي",
  large: "كبير",
  xlarge: "كبير جداً",
};

function readFontScaleSnapshot(): ReaderFontScale {
  if (typeof window === "undefined") return "normal";
  try {
    const val = window.localStorage.getItem(FONT_SCALE_KEY);
    if (val === "large" || val === "xlarge") return val;
  } catch {
    // Ignore storage restriction
  }
  return "normal";
}

function getFontScaleServerSnapshot(): ReaderFontScale {
  return "normal";
}

function subscribeFontScale(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(FONT_SCALE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(FONT_SCALE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function applyReaderScale(scale: ReaderFontScale): void {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.readerScale = scale;
  }
}

export interface ReaderControlsProps {
  slug: string;
  title: string;
  type: EditorialArticleType;
  kicker: string;
  readingTimeMin: number;
}

/**
 * Quiet inline reader utility strip: typography scale, Focus/Zen reading mode,
 * privacy-first local bookmarking and direct sharing links.
 */
export function ReaderControls({
  slug,
  title,
  type,
  kicker,
  readingTimeMin,
}: ReaderControlsProps) {
  const fontScale = useSyncExternalStore(
    subscribeFontScale,
    readFontScaleSnapshot,
    getFontScaleServerSnapshot
  );
  const panelId = useId();
  const [panel, setPanel] = useState<"font" | "share" | null>(null);
  const fontGroup = useRef<HTMLDivElement>(null);
  const shareGroup = useRef<HTMLDivElement>(null);
  const fontTrigger = useRef<HTMLButtonElement>(null);
  const shareTrigger = useRef<HTMLButtonElement>(null);
  const focusTrigger = useRef<HTMLButtonElement>(null);
  const focusExit = useRef<HTMLButtonElement>(null);
  const [zenMode, setZenMode] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");
  const shareUrl = typeof window === "undefined" ? null : articleShareUrl(window.location.origin, slug);
  const shareLinks = shareUrl ? buildArticleShareLinks(shareUrl, title) : [];

  useEffect(() => {
    if (copyStatus !== "copied") return;
    const timeout = window.setTimeout(() => setCopyStatus("idle"), 2500);
    return () => window.clearTimeout(timeout);
  }, [copyStatus]);

  useEffect(() => {
    applyReaderScale(fontScale);
  }, [fontScale]);

  useEffect(() => {
    if (!panel) return;
    const group = panel === "font" ? fontGroup.current : shareGroup.current;
    const trigger = panel === "font" ? fontTrigger.current : shareTrigger.current;
    const onOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !group?.contains(event.target)) setPanel(null);
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setPanel(null);
      trigger?.focus();
    };
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("keydown", onEscape);
    };
  }, [panel]);

  const closeOnBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
      setPanel(null);
    }
  };

  const exitFocusMode = useCallback(() => {
    delete document.documentElement.dataset.zenMode;
    setZenMode(false);
    focusTrigger.current?.focus();
  }, []);

  useEffect(() => {
    if (!zenMode) return;
    document.documentElement.dataset.zenMode = "true";
    focusExit.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") exitFocusMode();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      delete document.documentElement.dataset.zenMode;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [zenMode, exitFocusMode]);

  const handleScaleChange = (next: ReaderFontScale) => {
    try {
      window.localStorage.setItem(FONT_SCALE_KEY, next);
    } catch {
      // Ignore storage error
    }
    applyReaderScale(next);
    window.dispatchEvent(new Event(FONT_SCALE_EVENT));
    setPanel(null);
    fontTrigger.current?.focus();
  };

  const handleCopyLink = async () => {
    if (!shareUrl || !navigator.clipboard?.writeText) {
      setCopyStatus("error");
      return;
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
  };

  return (
    <>
      <div
        role="region"
        aria-label="أدوات راحة القراءة"
        className="flex items-center gap-[var(--space-1)] border-y border-border-hairline py-[var(--space-1)]"
      >
        <div ref={fontGroup} onBlur={closeOnBlur} className="relative">
          <button
            ref={fontTrigger}
            type="button"
            aria-label="حجم خط القراءة"
            aria-expanded={panel === "font"}
            aria-controls={`${panelId}-font`}
            onClick={() => setPanel(panel === "font" ? null : "font")}
            className={cn(toolbarControlClass, panel === "font" && "bg-surface-subtle text-ink-primary")}
          >
            <Type size={16} strokeWidth={1.5} aria-hidden="true" />
            الخط
            <ChevronDown size={12} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <div
            id={`${panelId}-font`}
            role="group"
            aria-label="أحجام خط القراءة"
            hidden={panel !== "font"}
            className={cn(panelClass, "start-0 w-max")}
          >
            <div className="flex gap-[var(--space-1)]">
              {(["normal", "large", "xlarge"] as const).map((scale) => (
                <button
                  key={scale}
                  type="button"
                  aria-pressed={fontScale === scale}
                  data-reader-scale-btn={scale}
                  onClick={() => handleScaleChange(scale)}
                  className={cn(
                    panelActionClass,
                    fontScale === scale && "bg-surface-subtle text-accent-primary",
                  )}
                >
                  {SCALE_LABELS[scale]}
                  {fontScale === scale ? <Check size={14} aria-hidden="true" /> : null}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          ref={focusTrigger}
          type="button"
          aria-pressed={zenMode}
          aria-label="وضع التركيز"
          data-zen-toggle="true"
          onClick={() => {
            setPanel(null);
            setZenMode(true);
          }}
          className={toolbarControlClass}
        >
          <Maximize2 size={16} strokeWidth={1.5} aria-hidden="true" />
          تركيز
        </button>

        <BookmarkButton
          slug={slug}
          title={title}
          type={type}
          kicker={kicker}
          readingTimeMin={readingTimeMin}
        />

        <div ref={shareGroup} onBlur={closeOnBlur} className="relative ms-auto">
          <button
            ref={shareTrigger}
            type="button"
            aria-label="مشاركة المادة"
            aria-expanded={panel === "share"}
            aria-controls={`${panelId}-share`}
            onClick={() => setPanel(panel === "share" ? null : "share")}
            className={cn(toolbarControlClass, panel === "share" && "bg-surface-subtle text-ink-primary")}
          >
            <Share2 size={16} strokeWidth={1.5} aria-hidden="true" />
            مشاركة
          </button>
          <div
            id={`${panelId}-share`}
            role="group"
            aria-label="خيارات المشاركة"
            hidden={panel !== "share"}
            className={cn(panelClass, "end-0 w-[calc(var(--space-24)+var(--space-24))]")}
          >
            <button
              type="button"
              onClick={handleCopyLink}
              aria-label="نسخ رابط المادة"
              className={cn(panelActionClass, "w-full")}
            >
              {copyStatus === "copied" ? (
                <Check size={16} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Copy size={16} strokeWidth={1.5} aria-hidden="true" />
              )}
              {copyStatus === "copied" ? "تم نسخ الرابط" : "نسخ الرابط"}
            </button>
            {shareLinks.map(({ label, href }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`مشاركة المادة عبر ${label}`}
                className={panelActionClass}
              >
                {label}
              </a>
            ))}
            <span
              role="status"
              className={copyStatus === "error" ? "block px-[var(--space-2)] pb-[var(--space-2)] text-[length:var(--text-caption)] text-ink-secondary" : "sr-only"}
            >
              {copyStatus === "copied" ? "تم نسخ الرابط" : null}
              {copyStatus === "error" ? "تعذّر نسخ الرابط. يمكنك نسخه من شريط العنوان." : null}
            </span>
          </div>
        </div>
      </div>

      {zenMode ? createPortal(
        <div className="fixed bottom-[var(--space-4)] end-[var(--space-4)] z-50">
          <button
            ref={focusExit}
            type="button"
            data-zen-exit="true"
            onClick={exitFocusMode}
            className={cn(toolbarControlClass, "border border-border-control bg-surface-elevated text-ink-primary shadow-[var(--shadow-floating)]")}
          >
            <Minimize2 size={16} strokeWidth={1.5} aria-hidden="true" />
            إنهاء وضع التركيز
          </button>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
