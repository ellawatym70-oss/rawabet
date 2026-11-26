"use client";

import type { MouseEvent } from "react";
import Image from "next/image";
import { Crosshair } from "lucide-react";
import { Button } from "@/components/ui/Button";

export interface FocalPointPickerProps {
  src: string;
  alt: string;
  focalX: number;
  focalY: number;
  onChange: (focalX: number, focalY: number) => void;
}

function clampCoord(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.min(1, Math.max(0, Math.round(value * 100) / 100));
}

/**
 * Interactive Focal Point Picker rendered with an SVG coordinate crosshair so no
 * physical left/top CSS positioning is required and coordinates remain accurate in RTL.
 */
export function FocalPointPicker({
  src,
  alt,
  focalX,
  focalY,
  onChange,
}: FocalPointPickerProps) {
  const safeX = clampCoord(focalX);
  const safeY = clampCoord(focalY);

  function handlePreviewClick(event: MouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = clampCoord((event.clientX - rect.left) / rect.width);
    const y = clampCoord((event.clientY - rect.top) / rect.height);
    onChange(x, y);
  }

  const pctX = Math.round(safeX * 100);
  const pctY = Math.round(safeY * 100);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[length:var(--text-caption)] font-medium text-ink-secondary">
          <Crosshair size={14} strokeWidth={1.5} aria-hidden="true" />
          <span>انقر على الصورة لتحديد نقطة التركيز البصري</span>
        </span>

        <div className="flex items-center gap-2">
          <span
            dir="ltr"
            className="text-[length:var(--text-caption)] text-ink-muted [font-variant-numeric:tabular-nums]"
          >
            {pctX}% × {pctY}%
          </span>
          {pctX !== 50 || pctY !== 50 ? (
            <Button
              type="button"
              variant="ghost"
              size="compact"
              onClick={() => onChange(0.5, 0.5)}
            >
              توسيط
            </Button>
          ) : null}
        </div>
      </div>

      <button
        type="button"
        onClick={handlePreviewClick}
        aria-label="تحديد نقطة التركيز على الصورة"
        className="relative block aspect-[16/10] w-full cursor-crosshair overflow-hidden rounded-[var(--radius-media)] border border-border-control bg-surface-subtle"
      >
        <Image
          src={src}
          alt={alt || "معاينة الصورة"}
          fill
          unoptimized={src.startsWith("blob:")}
          sizes="(max-width: 768px) 100vw, 560px"
          className="object-cover"
          style={{ objectPosition: `${pctX}% ${pctY}%` }}
        />

        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <line
            x1={pctX}
            y1={0}
            x2={pctX}
            y2={100}
            stroke="var(--surface-canvas)"
            strokeOpacity="0.65"
            strokeWidth="0.5"
            strokeDasharray="2 2"
          />
          <line
            x1={0}
            y1={pctY}
            x2={100}
            y2={pctY}
            stroke="var(--surface-canvas)"
            strokeOpacity="0.65"
            strokeWidth="0.5"
            strokeDasharray="2 2"
          />
          <circle
            cx={pctX}
            cy={pctY}
            r="3.2"
            fill="var(--accent-primary)"
            stroke="var(--surface-canvas)"
            strokeWidth="1.2"
          />
        </svg>
      </button>
    </div>
  );
}
