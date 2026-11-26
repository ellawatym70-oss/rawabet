import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "link";

export type ButtonSize = "public" | "studio" | "compact";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual hierarchy. Only one "primary" action should appear per screen. */
  variant?: ButtonVariant;
  /** "public" enforces >= 44px touch height; "studio" is 36px for Operate density. */
  size?: ButtonSize;
  /** Replaces label visually while preserving exact button width. */
  loading?: boolean;
  /** Optional explanation shown via title & aria-description when disabled. */
  disabledReason?: string;
  /** Solid danger fill reserved for destructive confirmation inside modals. */
  destructiveConfirm?: boolean;
  /** Optional leading line icon. Never pass decorative trailing arrows. */
  icon?: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "border border-transparent bg-accent-primary text-ink-on-accent hover:bg-accent-primary-hover active:bg-accent-primary-hover",
  secondary:
    "border border-border-control bg-transparent text-ink-primary hover:bg-surface-subtle active:bg-surface-subtle",
  ghost:
    "border border-transparent bg-transparent text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary active:bg-surface-subtle",
  danger:
    "border border-status-danger bg-transparent text-status-danger hover:bg-status-danger hover:text-ink-on-accent active:bg-status-danger active:text-ink-on-accent",
  link:
    "border border-transparent bg-transparent text-accent-primary underline decoration-1 underline-offset-4 hover:text-accent-primary-hover px-1",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  public:
    "min-h-[var(--control-height-public)] px-5 py-2 text-[length:var(--text-meta)] font-medium",
  studio:
    "min-h-[var(--control-height-studio)] px-3.5 py-1.5 text-[length:var(--text-meta)] font-medium",
  compact:
    "min-h-[32px] px-3 py-1 text-[length:var(--text-caption)] font-medium",
};

export function Button({
  variant = "secondary",
  size = "public",
  loading = false,
  disabled = false,
  disabledReason,
  destructiveConfirm = false,
  icon,
  type = "button",
  className,
  title,
  children,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const resolvedTitle =
    disabled && disabledReason ? disabledReason : title;

  const variantStyle =
    variant === "danger" && destructiveConfirm
      ? "border border-status-danger bg-status-danger text-ink-on-accent hover:opacity-90 active:opacity-90"
      : VARIANT_CLASSES[variant];

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      aria-disabled={isDisabled || undefined}
      title={resolvedTitle}
      className={cn(
        "inline-grid place-items-center rounded-[var(--radius-control)] leading-[var(--leading-meta)] transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)] select-none",
        "disabled:cursor-not-allowed disabled:opacity-50",
        SIZE_CLASSES[size],
        variant === "link" && "px-1",
        variantStyle,
        className
      )}
      {...props}
    >
      <span
        className={cn(
          "col-start-1 row-start-1 inline-flex items-center justify-center gap-2",
          loading && "invisible"
        )}
      >
        {icon ? <span className="shrink-0">{icon}</span> : null}
        <span>{children}</span>
      </span>

      {loading ? (
        <span className="col-start-1 row-start-1 inline-flex items-center justify-center">
          <Loader2
            size={16}
            strokeWidth={1.75}
            className="animate-spin"
            aria-hidden="true"
          />
          <span className="sr-only">جاري التنفيذ</span>
        </span>
      ) : null}
    </button>
  );
}
