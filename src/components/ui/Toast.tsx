"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from "lucide-react";
import { cn } from "@/lib/cn";

export type ToastTone = "calm" | "warning" | "danger" | "neutral";

export interface ToastInput {
  id?: string;
  message: string;
  tone?: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
}

export interface ToastRecord extends Required<Pick<ToastInput, "id" | "message" | "tone">> {
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastContextValue {
  pushToast: (toast: ToastInput) => string;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE_META: Record<
  ToastTone,
  { Icon: typeof CheckCircle2; iconClass: string }
> = {
  calm: { Icon: CheckCircle2, iconClass: "text-accent-calm" },
  warning: { Icon: AlertTriangle, iconClass: "text-status-warning" },
  danger: { Icon: AlertCircle, iconClass: "text-status-danger" },
  neutral: { Icon: Info, iconClass: "text-ink-secondary" },
};

const AUTO_DISMISS_MS = 4000;
const MAX_VISIBLE_TOASTS = 2;

export function ToastItem({
  toast,
  onDismiss,
}: {
  toast: ToastRecord;
  onDismiss: (id: string) => void;
}) {
  const [paused, setPaused] = useState(false);
  const { Icon, iconClass } = TONE_META[toast.tone];

  useEffect(() => {
    if (paused) {
      return;
    }
    const timer = window.setTimeout(() => {
      onDismiss(toast.id);
    }, AUTO_DISMISS_MS);

    return () => window.clearTimeout(timer);
  }, [paused, toast.id, onDismiss]);

  return (
    <div
      role="status"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      className={cn(
        "flex items-center justify-between gap-3 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated px-4 py-3 text-ink-primary shadow-[var(--shadow-floating)] transition-opacity duration-[var(--motion-base)] ease-[var(--motion-ease)]"
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <Icon
          size={18}
          strokeWidth={1.75}
          className={cn("shrink-0", iconClass)}
          aria-hidden="true"
        />
        <p className="text-[length:var(--text-meta)] font-medium leading-[var(--leading-meta)] text-ink-primary">
          {toast.message}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {toast.onAction ? (
          <button
            type="button"
            onClick={() => {
              toast.onAction?.();
              onDismiss(toast.id);
            }}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center rounded-[var(--radius-control)] px-2.5 text-[length:var(--text-caption)] font-semibold text-accent-primary transition-colors duration-[var(--motion-fast)] hover:bg-surface-subtle"
          >
            {toast.actionLabel || "تراجع"}
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          aria-label="إغلاق الإشعار"
          className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-[var(--radius-control)] text-ink-muted transition-colors duration-[var(--motion-fast)] hover:bg-surface-subtle hover:text-ink-primary"
        >
          <X size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const counterRef = useRef(0);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback((input: ToastInput) => {
    counterRef.current += 1;
    const id = input.id ?? `toast-${counterRef.current}`;
    const next: ToastRecord = {
      id,
      message: input.message,
      tone: input.tone ?? "calm",
      actionLabel: input.actionLabel,
      onAction: input.onAction,
    };

    setToasts((prev) => [...prev.filter((t) => t.id !== id), next].slice(-MAX_VISIBLE_TOASTS));
    return id;
  }, []);

  return (
    <ToastContext.Provider value={{ pushToast, dismissToast }}>
      {children}
      <div
        role="region"
        aria-label="الإشعارات"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col gap-2 sm:inset-x-auto sm:bottom-6 sm:start-6 sm:w-full sm:max-w-sm"
      >
        {toasts.map((toast) => (
          <div key={toast.id} className="pointer-events-auto">
            <ToastItem toast={toast} onDismiss={dismissToast} />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}
