"use client";

import { useState } from "react";
import Image from "next/image";
import { Play, VideoOff } from "lucide-react";
import { cn } from "@/lib/cn";
import {
  extractYouTubeVideoId,
  getYouTubeEmbedUrl,
  getYouTubePosterUrl,
} from "@/lib/youtube";

export interface YouTubeFacadeProps {
  /** YouTube watch/shorts/youtu.be/embed URL or raw 11-char videoId. */
  urlOrId: string;
  /** Required accessible Arabic video title. */
  title: string;
  caption?: string;
  credit?: string;
  className?: string;
}

/**
 * Zero-Egress Click-to-Load YouTube Privacy Facade (P0).
 * Mounts zero iframes or third-party YouTube scripts until the reader clicks Play,
 * then loads youtube-nocookie.com inline within the article column.
 */
export function YouTubeFacade({
  urlOrId,
  title,
  caption,
  credit,
  className,
}: YouTubeFacadeProps) {
  const [isActivated, setIsActivated] = useState(false);
  const videoId = extractYouTubeVideoId(urlOrId);

  if (!videoId) {
    return (
      <figure className={cn("flex flex-col gap-2", className)}>
        <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle p-6 text-center">
          <VideoOff
            size={24}
            strokeWidth={1.5}
            className="text-ink-muted"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="text-[length:var(--text-meta)] font-medium text-ink-primary">
              تعذّر عرض الفيديو
            </p>
            <p className="text-[length:var(--text-caption)] text-ink-secondary">
              الرابط المدخل ليس رابط يوتيوب صالحاً. تحقق من الرابط ثم أعد المحاولة.
            </p>
          </div>
        </div>
      </figure>
    );
  }

  const posterUrl = getYouTubePosterUrl(videoId);
  const embedUrl = getYouTubeEmbedUrl(videoId);

  return (
    <figure className={cn("flex flex-col gap-2.5", className)}>
      <div className="relative aspect-video w-full overflow-hidden rounded-[var(--radius-media)] border border-border-hairline bg-surface-subtle">
        {isActivated ? (
          <iframe
            src={embedUrl}
            title={title}
            className="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            onClick={() => setIsActivated(true)}
            aria-label={`تشغيل الفيديو: ${title}`}
            className="group relative block h-full w-full cursor-pointer text-start focus-visible:outline-offset-[-2px]"
          >
            <Image
              src={posterUrl}
              alt={title}
              fill
              sizes="(max-width: 768px) 100vw, 680px"
              className="object-cover"
            />

            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ background: "var(--media-scrim)" }}
            />

            <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-[var(--radius-pill)] bg-accent-primary text-ink-on-accent shadow-[var(--shadow-floating)] transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)] group-hover:bg-accent-primary-hover">
                <Play
                  size={22}
                  strokeWidth={1.75}
                  className="fill-current"
                  aria-hidden="true"
                />
              </span>
            </span>

            <span
              className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-4"
              style={{ color: "var(--media-overlay-ink)" }}
            >
              <span className="text-[length:var(--text-ui)] font-semibold leading-[var(--leading-h3)]">
                {title}
              </span>
              <span className="shrink-0 rounded-[var(--radius-control)] border border-current/30 px-2.5 py-1 text-[length:var(--text-caption)] font-medium">
                تشغيل خاص
              </span>
            </span>
          </button>
        )}
      </div>

      {caption || credit ? (
        <figcaption className="flex flex-wrap items-baseline justify-between gap-2 text-[length:var(--text-caption)] leading-[var(--leading-caption)]">
          {caption ? <span className="text-ink-secondary">{caption}</span> : null}
          {credit ? <span className="text-ink-muted">{credit}</span> : null}
        </figcaption>
      ) : null}
    </figure>
  );
}
