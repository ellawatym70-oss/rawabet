import { BrandMark } from "@/components/brand/BrandMark";
import { cn } from "@/lib/cn";

export interface SectionDividerProps {
  /** Reserves the broken-link mark strictly for major editorial breaks (§3.2). */
  withBrandMark?: boolean;
  label?: string;
  className?: string;
}

export function SectionDivider({
  withBrandMark = false,
  label,
  className,
}: SectionDividerProps) {
  if (!withBrandMark && !label) {
    return (
      <hr
        className={cn("my-8 border-0 border-t border-border-hairline", className)}
      />
    );
  }

  return (
    <div
      role="separator"
      aria-label={label}
      className={cn("my-10 flex items-center gap-4", className)}
    >
      <span className="h-px flex-1 bg-border-hairline" aria-hidden="true" />
      {withBrandMark ? (
        <BrandMark
          size={18}
          variant="mono"
          decorative
          className="text-ink-muted"
        />
      ) : null}
      {label ? (
        <span className="text-[length:var(--text-caption)] font-medium text-ink-muted">
          {label}
        </span>
      ) : null}
      <span className="h-px flex-1 bg-border-hairline" aria-hidden="true" />
    </div>
  );
}
