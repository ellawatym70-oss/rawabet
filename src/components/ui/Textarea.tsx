import type { TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
  density?: "public" | "studio";
}

export function Textarea({
  hasError = false,
  density = "public",
  rows = 4,
  className,
  ...props
}: TextareaProps) {
  return (
    <textarea
      rows={rows}
      aria-invalid={hasError || undefined}
      className={cn(
        "w-full rounded-[var(--radius-control)] border bg-surface-elevated px-3.5 py-2.5 text-start leading-[var(--leading-ui)] text-ink-primary placeholder:text-ink-muted transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)]",
        "disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-60",
        density === "studio"
          ? "text-[length:var(--text-ui-studio)]"
          : "text-[length:var(--text-ui)]",
        hasError
          ? "border-status-danger focus-visible:outline-status-danger"
          : "border-border-control hover:border-ink-secondary",
        className
      )}
      {...props}
    />
  );
}
