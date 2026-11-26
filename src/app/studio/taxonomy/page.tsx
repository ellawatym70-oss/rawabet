import { StudioSectionStub } from "@/components/studio/StudioSectionStub";

export default function StudioTaxonomyPage() {
  return (
    <StudioSectionStub
      title="التصنيفات والملفات"
      description="تنظيم المحاور والزوايا والوسوم والملفات الخاصة وتنسيق الصفحة الأولى."
      nextPath="/studio/taxonomy"
      allowedRoles={["admin", "editor_in_chief"]}
    />
  );
}
