import { StudioSectionStub } from "@/components/studio/StudioSectionStub";

export default function StudioTeamPage() {
  return (
    <StudioSectionStub
      title="الفريق والكتّاب"
      description="إدارة أعضاء غرفة الأخبار والملفات التعريفية العلنية وصلاحية تدقيق الحقائق."
      nextPath="/studio/team"
      allowedRoles={["admin", "editor_in_chief"]}
    />
  );
}
