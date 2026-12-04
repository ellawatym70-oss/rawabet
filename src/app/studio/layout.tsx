import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { StudioLoadingFallback, StudioSessionGate } from "@/components/studio/views/StudioSessionGate";

export const metadata: Metadata = {
  title: "غرفة التحرير",
  robots: {
    index: false,
    follow: false,
  },
};

export default function StudioLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<StudioLoadingFallback />}>
      <StudioSessionGate>{children}</StudioSessionGate>
    </Suspense>
  );
}
