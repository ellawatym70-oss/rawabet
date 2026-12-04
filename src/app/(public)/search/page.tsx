import { Suspense } from "react";
import type { Metadata } from "next";
import { SearchClient, SearchLoading } from "@/components/public/SearchClient";

export const metadata: Metadata = {
  title: "البحث",
  description:
    "ابحث في المقالات والتحقيقات والتقارير العربية المنشورة على منصة روابط.",
};

export default function SearchPage() {
  return (
    <Suspense fallback={<SearchLoading />}>
      <SearchClient />
    </Suspense>
  );
}
