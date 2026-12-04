import Link from "next/link";
import { BrandMark } from "@/components/brand/BrandMark";
import { cn } from "@/lib/cn";
import { Button } from "./Button";

export interface StateNoticeProps {
  variant: "empty" | "error";
  title: string;
  description: string;
  headingAs?: "h2" | "h3";
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  className?: string;
}

/**
 * Calm Empty & Error notice using the broken-link mark strictly where permitted (§3.2).
 */
export function StateNotice({
  variant,
  title,
  description,
  headingAs: Heading = "h3",
  actionLabel,
  actionHref,
  onAction,
  className,
}: StateNoticeProps) {
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "flex flex-col items-center justify-center gap-4 rounded-[var(--radius-container)] border border-border-hairline bg-surface-subtle px-6 py-10 text-center",
        className
      )}
    >
      <BrandMark
        size={40}
        variant={variant === "error" ? "color" : "mono"}
        decorative
        className={variant === "empty" ? "text-ink-muted" : undefined}
      />

      <div className="max-w-md space-y-1.5">
        <Heading className="text-[length:var(--text-h3)] font-semibold leading-[var(--leading-h3)] text-ink-primary">
          {title}
        </Heading>
        <p className="text-[length:var(--text-meta)] leading-[var(--leading-meta)] text-ink-secondary">
          {description}
        </p>
      </div>

      {actionLabel && actionHref ? (
        <Link
          href={actionHref}
          className="inline-flex min-h-[var(--control-height-public)] items-center justify-center rounded-[var(--radius-control)] border border-border-control bg-surface-elevated px-5 text-[length:var(--text-meta)] font-medium text-ink-primary transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:bg-surface-canvas"
        >
          {actionLabel}
        </Link>
      ) : actionLabel && onAction ? (
        <Button
          variant={variant === "error" ? "primary" : "secondary"}
          size="public"
          onClick={onAction}
        >
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
