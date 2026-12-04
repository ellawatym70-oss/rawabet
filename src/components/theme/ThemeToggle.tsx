"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/cn";

type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "rawabet-theme";
const THEME_EVENT = "rawabet-theme-change";

function readTheme(): ThemeMode {
  if (typeof document === "undefined") {
    return "light";
  }

  const attr = document.documentElement.dataset.theme;
  if (attr === "dark" || attr === "light") {
    return attr;
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function subscribeTheme(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onChange = () => callback();

  window.addEventListener(THEME_EVENT, onChange);
  window.addEventListener("storage", onChange);
  media.addEventListener("change", onChange);

  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onChange);
    media.removeEventListener("change", onChange);
  };
}

function getServerTheme(): ThemeMode {
  return "light";
}

/**
 * Calm Light ("الوضع الفاتح") / Dark ("الوضع الداكن") toggle synced with
 * document[data-theme] and localStorage.
 */
export function ThemeToggle({ placement = "toolbar" }: { placement?: "toolbar" | "drawer" }) {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, getServerTheme);
  const isDark = theme === "dark";

  const handleToggle = () => {
    const next: ThemeMode = isDark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota / privacy-mode errors gracefully
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={isDark}
      aria-label={isDark ? "التبديل إلى الوضع الفاتح" : "التبديل إلى الوضع الداكن"}
      className={cn(
        "inline-flex min-h-[var(--control-height-public)] items-center gap-2 rounded-[var(--radius-control)] border border-border-control px-3 text-ink-primary transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)]",
        placement === "drawer"
          ? "w-full flex-row-reverse justify-between bg-surface-subtle hover:bg-surface-elevated"
          : "bg-transparent hover:bg-surface-subtle",
      )}
      style={{ fontSize: "var(--text-meta)", fontWeight: 500 }}
    >
      {isDark ? (
        <Sun size={18} strokeWidth={1.5} aria-hidden="true" />
      ) : (
        <Moon size={18} strokeWidth={1.5} aria-hidden="true" />
      )}
      <span>{isDark ? "الوضع الفاتح" : "الوضع الداكن"}</span>
    </button>
  );
}
