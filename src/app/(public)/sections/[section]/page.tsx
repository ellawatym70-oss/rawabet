import { Suspense } from "react";
import type { Metadata } from "next";
import { SectionView } from "@/components/public/SectionView";
import { PublicViewLoading } from "@/components/public/PublicView";
import { getSectionByUrlSlug, PUBLIC_SECTIONS } from "@/lib/format/arabic";

export function generateStaticParams() {
  return PUBLIC_SECTIONS.map((sec) => ({ section: sec.urlSlug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  const descriptor = getSectionByUrlSlug(section);
  if (!descriptor) {
    return { title: "قسم غير موجود" };
  }
  return {
    title: descriptor.heading,
    description: descriptor.description,
  };
}

export default function SectionPage() {
  return (
    <Suspense fallback={<PublicViewLoading />}>
      <SectionView />
    </Suspense>
  );
}
