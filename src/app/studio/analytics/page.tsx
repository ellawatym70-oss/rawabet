import { StudioSectionStub } from "@/components/studio/StudioSectionStub";

export default function StudioAnalyticsPage() {
  return (
    <StudioSectionStub
      title="التحليلات الأخلاقية"
      description="متابعة القراءة النشطة ومعدل الإتمام المجمّع دون تتبع شخصي."
      nextPath="/studio/analytics"
      allowedRoles={["admin", "editor_in_chief", "editor"]}
    />
  );
}
