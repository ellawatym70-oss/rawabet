import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthorView } from "@/components/public/AuthorView";
import { PublicViewLoading } from "@/components/public/PublicView";
import { getPublicAuthorBySlug } from "@/lib/public/queries";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const author = await getPublicAuthorBySlug(decodeURIComponent(slug));
  if (!author) {
    return { title: "كاتب غير موجود" };
  }
  return {
    title: author.fullName,
    description: author.bio || `المواد المنشورة لـ ${author.fullName} على منصة روابط.`,
  };
}

export default function AuthorPage() {
  return (
    <Suspense fallback={<PublicViewLoading />}>
      <AuthorView />
    </Suspense>
  );
}
