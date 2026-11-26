import { Suspense } from "react";
import { MediaLibraryClient } from "@/components/studio/media/MediaLibraryClient";
import { StateNotice } from "@/components/ui/StateNotice";
import { canUploadMedia } from "@/lib/auth/rbac";
import { requireEditorialUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

async function StudioMediaContent() {
  const auth = await requireEditorialUser("/studio/media");
  if (auth.status !== "active") {
    return null;
  }

  if (!canUploadMedia(auth.profile)) {
    return (
      <StateNotice
        variant="error"
        title="لا توجد صلاحية كافية"
        description="الوصول إلى مكتبة الوسائط غير متاح لدورك الحالي."
        actionLabel="العودة إلى اليوم"
        actionHref="/studio"
      />
    );
  }

  const supabase = await createClient();
  const { data: assets } = await supabase
    .from("media")
    .select(
      "id, storage_path, mime_type, size_bytes, width, height, alt_text, caption, credit, license, focal_x, focal_y, uploaded_by, created_at, updated_at"
    )
    .order("created_at", { ascending: false })
    .limit(60);

  return (
    <MediaLibraryClient
      initialAssets={assets ?? []}
      profile={auth.profile}
    />
  );
}

export default function StudioMediaPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
          جاري تحميل مكتبة الوسائط…
        </div>
      }
    >
      <StudioMediaContent />
    </Suspense>
  );
}
