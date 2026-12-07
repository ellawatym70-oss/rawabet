import { Suspense, type ReactNode } from "react";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import { PublicChrome } from "@/components/public/PublicChrome";
import { PublicHistoryControls } from "@/components/public/PublicHistoryControls";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface-canvas text-ink-primary">
      <PublicChrome>
        <PublicHeader />
        <main className="flex-1" style={{ minBlockSize: "calc(100svh - var(--nav-height))" }}>
          <Suspense fallback={null}><PublicHistoryControls /></Suspense>
          {children}
        </main>
        <PublicFooter />
      </PublicChrome>
    </div>
  );
}
