import { StudioSectionStub } from "@/components/studio/StudioSectionStub";

export default function StudioMediaPage() {
  return (
    <StudioSectionStub
      title="مكتبة الوسائط"
      description="رفع الصور التحريرية وتوثيق الوصف البديل وحقوق النشر ونقطة التركيز."
      nextPath="/studio/media"
      allowedRoles={["admin", "editor_in_chief", "editor", "writer", "media_manager"]}
    />
  );
}
