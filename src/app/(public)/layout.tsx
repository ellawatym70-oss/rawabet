import type { ReactNode } from "react";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import { PublicChrome } from "@/components/public/PublicChrome";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface-canvas text-ink-primary">
      <PublicChrome>
        <PublicHeader />
        <main className="flex-1">{children}</main>
        <PublicFooter />
      </PublicChrome>
    </div>
  );
}
