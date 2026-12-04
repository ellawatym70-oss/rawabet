import { getPublicSupabaseEnv } from "@/lib/env";

/** Builds the public URL for a media object using the configured Supabase origin. */
export function getMediaPublicUrl(storagePath: string): string {
  const { url } = getPublicSupabaseEnv();
  const base = url.replace(/\/+$/g, "");
  const cleanPath = storagePath.replace(/^\/+/g, "");
  return `${base}/storage/v1/object/public/media/${cleanPath}`;
}
