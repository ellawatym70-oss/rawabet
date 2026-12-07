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
      <StudioSessionGate firebaseEnabled={process.env.RAWABET_FIREBASE_ENROLLMENT === "1"}>{children}</StudioSessionGate>
    </Suspense>
  );
}
