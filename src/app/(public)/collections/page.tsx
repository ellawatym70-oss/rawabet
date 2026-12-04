import { Suspense } from "react";
import type { Metadata } from "next";
import { CollectionsView } from "@/components/public/CollectionsView";
import { PublicViewLoading } from "@/components/public/PublicView";

export const metadata: Metadata = {
  title: "ملفات خاصة",
  description:
    "ملفات تحريرية مجمّعة تربط التحقيقات والحوارات والتقارير حول قضية رقمية واحدة.",
};

export default function CollectionsPage() {
  return (
    <Suspense fallback={<PublicViewLoading />}>
      <CollectionsView />
    </Suspense>
  );
}
