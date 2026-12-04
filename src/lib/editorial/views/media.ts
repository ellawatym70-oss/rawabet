import type { MediaLibraryClient } from "@/components/studio/media/MediaLibraryClient";
import { createClient } from "@/lib/supabase/server";
import type { EditorialProfile } from "@/lib/auth/rbac";
import type { ComponentProps } from "react";

export async function loadMedia(profile: EditorialProfile) {
  const supabase = await createClient();
  const { data: assets } = await supabase
    .from("media")
    .select(
      "id, storage_path, mime_type, size_bytes, width, height, alt_text, caption, credit, license, focal_x, focal_y, uploaded_by, created_at, updated_at"
    )
    .order("created_at", { ascending: false })
    .limit(60);


  return {
    initialAssets: assets ?? [], profile: profile,
  } satisfies ComponentProps<typeof MediaLibraryClient>;
}
