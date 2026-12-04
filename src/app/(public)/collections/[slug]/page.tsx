import { Suspense } from "react";
import type { Metadata } from "next";
import { CollectionView } from "@/components/public/CollectionView";
import { PublicViewLoading } from "@/components/public/PublicView";
import { getPublishedCollectionRecord } from "@/lib/public/queries";
interface CollectionDetailProps { params: Promise<{ slug: string }> }

export async function generateMetadata({
  params,
}: CollectionDetailProps): Promise<Metadata> {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const collection = await getPublishedCollectionRecord(decoded);
  if (!collection) {
    return { title: "ملف غير موجود" };
  }
  return {
    title: collection.title,
    description: collection.intro || collection.title,
  };
}

export default function CollectionPage() {
  return (
    <Suspense fallback={<PublicViewLoading />}>
      <CollectionView />
    </Suspense>
  );
}
