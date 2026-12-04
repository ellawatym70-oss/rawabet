"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { PublicViewData } from "@/lib/public/view-loaders";

type ChromeData = PublicViewData<"chrome">;
const ChromeContext = createContext<ChromeData | null>(null);

export function usePublicChrome() {
  return useContext(ChromeContext);
}

export function PublicChrome({ children }: { children: ReactNode }) {
  const [data, setData] = useState<ChromeData | null>(null);

  useEffect(() => {
    let request: AbortController | undefined;
    async function load() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      try {
        const response = await fetch("/api/public/views/chrome", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (response.ok) {
          const result: ChromeData = await response.json();
          if (!controller.signal.aborted) setData(result);
        }
      } catch {
        // Keep the existing navigation available when refreshing offline.
      }
    }
    const refresh = () => void load();
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    return () => {
      request?.abort();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
    };
  }, []);

  return <ChromeContext.Provider value={data}>{children}</ChromeContext.Provider>;
}
