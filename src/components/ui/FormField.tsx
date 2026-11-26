import type { ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/cn";

export interface FormFieldProps {
  /** Matches the child control's id attribute for accessible label binding. */
  htmlFor: string;
  /** Visible Arabic label positioned strictly above the input control. */
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Helper to compute consistent aria-describedby IDs for form controls.
 */
export function getFieldDescribedBy(
  id: string,
  options: { hint?: string; error?: string }
): string | undefined {
  const ids: string[] = [];
  if (options.hint) {
    ids.push(`${id}-hint`);
  }
  if (options.error) {
    ids.push(`${id}-error`);
  }
  return ids.length > 0 ? ids.join(" ") : undefined;
}

export function FormField({
  htmlFor,
  label,
  required = false,
  hint,
  error,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={cn("flex flex-col gap-2 text-start", className)}>
      <label
        htmlFor={htmlFor}
        className="inline-flex items-center gap-1 text-[length:var(--text-meta)] font-medium leading-[var(--leading-meta)] text-ink-primary"
      >
        <span>{label}</span>
        {required ? (
          <span className="text-accent-primary" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>

      {children}

      {hint ? (
        <p
          id={`${htmlFor}-hint`}
          className="text-[length:var(--text-caption)] leading-[var(--leading-caption)] text-ink-muted"
        >
          {hint}
        </p>
      ) : null}

      {error ? (
        <p
          id={`${htmlFor}-error`}
          role="alert"
          className="inline-flex items-start gap-1.5 text-[length:var(--text-caption)] font-medium leading-[var(--leading-caption)] text-status-danger"
        >
          <AlertCircle
            size={15}
            strokeWidth={1.75}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
