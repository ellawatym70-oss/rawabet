import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthorsView } from "@/components/public/AuthorsView";
import { PublicViewLoading } from "@/components/public/PublicView";

export const metadata: Metadata = {
  title: "الكتّاب وفريق التحرير",
  description:
    "تعرّف على الصحفيين والباحثين والكتّاب المشاركين في تحرير مواد روابط.",
};

export default function AuthorsPage() {
  return (
    <Suspense fallback={<PublicViewLoading />}>
      <AuthorsView />
    </Suspense>
  );
}
