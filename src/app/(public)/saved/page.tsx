import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { SavedListClient } from "@/components/public/SavedListClient";
import { getPublicSiteSettings } from "@/lib/public/queries";

export const metadata: Metadata = {
  title: "قائمة القراءة لاحقاً",
  description:
    "قائمة القراءة المحفوظة محلياً على جهازك دون حسابات أو ملفات تتبع.",
};

export default async function SavedReadingListPage() {
  const settings = await getPublicSiteSettings();

  return (
    <div
      className="mx-auto w-full px-4 py-8 md:px-6 md:py-12"
      style={{ maxWidth: "var(--container-max)" }}
    >
      <Breadcrumbs items={[{ label: "قائمة القراءة لاحقاً" }]} />
      <div className="max-w-4xl">
        <SavedListClient numeralStyle={settings.numeralStyle.article} />
      </div>
    </div>
  );
}
