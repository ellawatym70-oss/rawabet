import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
  density?: "public" | "studio";
  /** Use "ltr" for emails, URLs, slugs, or codes while aligning neatly on the RTL end edge. */
  latinAlign?: boolean;
}

export function Input({
  hasError = false,
  density = "public",
  latinAlign = false,
  className,
  dir,
  ...props
}: InputProps) {
  const isLtr = dir === "ltr" || latinAlign;

  return (
    <input
      dir={isLtr ? "ltr" : dir}
      aria-invalid={hasError || undefined}
      className={cn(
        "w-full rounded-[var(--radius-control)] border bg-surface-elevated px-3.5 text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-primary placeholder:text-ink-muted transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)]",
        "disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-60",
        density === "studio"
          ? "min-h-[var(--control-height-studio)] text-[length:var(--text-ui-studio)]"
          : "min-h-[var(--control-height-public)]",
        hasError
          ? "border-status-danger focus-visible:outline-status-danger"
          : "border-border-control hover:border-ink-secondary",
        isLtr ? "text-end" : "text-start",
        className
      )}
      {...props}
    />
  );
}
