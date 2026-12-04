"use client";

import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";

export interface GlossaryPopoverProps {
  term: string;
  explanation: string;
}

/**
 * Calm inline term explainer with dotted underline trigger,
 * Escape / outside-click dismissal, and full keyboard accessibility.
 */
export function GlossaryPopover({ term, explanation }: GlossaryPopoverProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const containerRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!explanation.trim()) {
    return <span>{term}</span>;
  }

  return (
    <span ref={containerRef} className="relative inline">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((prev) => !prev)}
        className="inline cursor-pointer underline decoration-dotted decoration-accent-primary underline-offset-4 text-ink-primary transition-colors duration-[var(--motion-fast)] hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-accent-primary"
      >
        {term}
      </button>

      {open ? (
        <span
          id={panelId}
          role="note"
          aria-label={`تعريف مصطلح ${term}`}
          className="my-2 block rounded-[var(--radius-callout)] border border-border-control bg-surface-elevated p-3.5 font-sans text-[length:var(--text-meta)] leading-[var(--leading-meta)] text-ink-secondary shadow-[var(--shadow-subtle)]"
        >
          <span className="mb-1 flex items-center justify-between gap-3">
            <span className="font-semibold text-accent-primary">{term}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="إغلاق شرح المصطلح"
              className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-control)] text-ink-muted hover:bg-surface-subtle hover:text-ink-primary"
            >
              <X size={14} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </span>
          <span className="block text-ink-primary">{explanation}</span>
        </span>
      ) : null}
    </span>
  );
}
