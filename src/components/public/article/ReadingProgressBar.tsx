"use client";

import { useEffect, useState } from "react";

/**
 * Calm 2px reading progress line strictly reserved for long-form formats
 * (investigation, story, data_report). Passive rAF scroll listener.
 */
export function ReadingProgressBar() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let rafId = 0;

    const computeProgress = () => {
      rafId = 0;
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      if (maxScroll <= 0) {
        setProgress(0);
        return;
      }
      const next = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      setProgress(next);
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(computeProgress);
    };

    computeProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  if (progress === 0) return null;

  return (
    <div
      aria-hidden="true"
      data-testid="reading-progress-bar"
      className="rawabet-reading-progress pointer-events-none fixed inset-x-0 z-40 h-[var(--nav-divider-width)]"
    >
      <div
        className="h-full w-full bg-accent-primary"
        style={{
          transformOrigin: "right center",
          transform: `scaleX(${progress})`,
        }}
      />
    </div>
  );
}
