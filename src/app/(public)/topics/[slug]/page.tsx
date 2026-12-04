import { Suspense } from "react";
import type { Metadata } from "next";
import { TopicView } from "@/components/public/TopicView";
import { PublicViewLoading } from "@/components/public/PublicView";
import { getPublicTopicBySlug } from "@/lib/public/queries";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const topic = await getPublicTopicBySlug(decodeURIComponent(slug));
  if (!topic) {
    return { title: "موضوع غير موجود" };
  }
  return {
    title: `موضوع: ${topic.name}`,
    description: `تصفّح جميع المواد والتحقيقات المصنّفة تحت موضوع «${topic.name}» في منصة روابط.`,
  };
}

export default function TopicPage() {
  return (
    <Suspense fallback={<PublicViewLoading />}>
      <TopicView />
    </Suspense>
  );
}
