import type { SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
  density?: "public" | "studio";
}

export function Select({
  hasError = false,
  density = "public",
  className,
  children,
  ...props
}: SelectProps) {
  return (
    <div className="relative w-full">
      <select
        aria-invalid={hasError || undefined}
        className={cn(
          "w-full appearance-none rounded-[var(--radius-control)] border bg-surface-elevated pe-10 ps-3.5 text-start leading-[var(--leading-ui)] text-ink-primary transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)]",
          "disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-60",
          density === "studio"
            ? "min-h-[var(--control-height-studio)] text-[length:var(--text-ui-studio)]"
            : "min-h-[var(--control-height-public)] text-[length:var(--text-ui)]",
          hasError
            ? "border-status-danger focus-visible:outline-status-danger"
            : "border-border-control hover:border-ink-secondary",
          className
        )}
        {...props}
      >
        {children}
      </select>

      <ChevronDown
        size={16}
        strokeWidth={1.5}
        aria-hidden="true"
        className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-ink-secondary"
      />
    </div>
  );
}
