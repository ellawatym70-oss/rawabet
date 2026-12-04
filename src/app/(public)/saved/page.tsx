import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { SavedReadingList } from "@/components/public/SavedReadingList";

export const metadata: Metadata = {
  title: "قائمة القراءة لاحقاً",
  description:
    "قائمة القراءة المحفوظة محلياً على جهازك دون حسابات أو ملفات تتبع.",
};

export default function SavedReadingListPage() {
  return (
    <div
      className="mx-auto w-full px-4 py-8 md:px-6 md:py-12"
      style={{ maxWidth: "var(--container-max)" }}
    >
      <Breadcrumbs items={[{ label: "قائمة القراءة لاحقاً" }]} />
      <div className="max-w-4xl">
        <SavedReadingList />
      </div>
    </div>
  );
}
