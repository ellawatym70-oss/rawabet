import { Suspense } from "react";
import type { Metadata } from "next";
import { ArchiveView } from "@/components/public/ArchiveView";
import { PublicViewLoading } from "@/components/public/PublicView";

export const metadata: Metadata = {
  title: "الأرشيف الكامل",
  description:
    "تصفّح التسلسل الزمني الكامل للمواد والتحقيقات والحوارات والتقارير المنشورة على روابط.",
};

export default function ArchivePage() {
  return (
    <Suspense fallback={<PublicViewLoading />}>
      <ArchiveView />
    </Suspense>
  );
}
