import { StudioSectionStub } from "@/components/studio/StudioSectionStub";

export default function StudioSettingsPage() {
  return (
    <StudioSectionStub
      title="إعدادات المنصة"
      description="ضبط بيانات المنصة العامة وسياسة الأرقام وصلاحيات الحسابات."
      nextPath="/studio/settings"
      allowedRoles={["admin"]}
    />
  );
}
