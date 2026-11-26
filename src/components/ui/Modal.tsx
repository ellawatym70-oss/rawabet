"use client";

import { useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "./Button";

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  size?: "sm" | "md" | "lg";
  /** Optional explicit element ref to restore focus to when closed in controlled mode. */
  returnFocusRef?: RefObject<HTMLElement | null>;
  footer?: ReactNode;
  children: ReactNode;
}

const MAX_WIDTH_BY_SIZE = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
};

/**
 * Focus-trapped RTL Dialog built over @radix-ui/react-dialog.
 * Supports Escape, backdrop dismiss, floating elevation, explicit Arabic close control,
 * and reliable focus restoration in controlled mode.
 */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  size = "md",
  returnFocusRef,
  footer,
  children,
}: ModalProps) {
  const descriptionId = useId();
  const contentRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    if (!open || typeof document === "undefined") {
      return;
    }
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      active !== document.body &&
      !contentRef.current?.contains(active)
    ) {
      previousFocusRef.current = active;
    }
  }, [open]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-50 transition-opacity duration-[var(--motion-base)] ease-[var(--motion-ease)]"
          style={{ background: "var(--backdrop-scrim)" }}
        />

        <Dialog.Content
          ref={contentRef}
          dir="rtl"
          lang="ar"
          aria-describedby={description ? descriptionId : undefined}
          onCloseAutoFocus={(event) => {
            const target = returnFocusRef?.current ?? previousFocusRef.current;
            if (target && target.isConnected) {
              event.preventDefault();
              window.requestAnimationFrame(() => {
                target.focus();
              });
            }
          }}
          className={cn(
            "fixed inset-0 z-50 m-auto h-fit max-h-[85dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-6 text-start text-ink-primary shadow-[var(--shadow-floating)]",
            MAX_WIDTH_BY_SIZE[size]
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-border-hairline pb-4">
            <div className="space-y-1">
              <Dialog.Title className="text-[length:var(--text-h3)] font-semibold leading-[var(--leading-h3)] text-ink-primary">
                {title}
              </Dialog.Title>
              {description ? (
                <Dialog.Description
                  id={descriptionId}
                  className="text-[length:var(--text-meta)] leading-[var(--leading-meta)] text-ink-secondary"
                >
                  {description}
                </Dialog.Description>
              ) : null}
            </div>

            <Dialog.Close asChild>
              <Button
                variant="ghost"
                size="public"
                aria-label="إغلاق"
                className="shrink-0 px-3"
                icon={<X size={16} strokeWidth={1.5} aria-hidden="true" />}
              >
                <span>إغلاق</span>
              </Button>
            </Dialog.Close>
          </div>

          <div className="py-5 text-[length:var(--text-ui)] leading-[var(--leading-ui)]">
            {children}
          </div>

          {footer ? (
            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border-hairline pt-4">
              {footer}
            </div>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
