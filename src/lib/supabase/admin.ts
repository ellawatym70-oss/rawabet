import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getServerSupabaseSecretEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Strictly server-only Supabase admin client using SUPABASE_SECRET_KEY.
 * Never import this file from Client Components or expose it to the browser.
 */
export function createAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error(
      "Security violation: createAdminClient() is strictly server-only."
    );
  }

  const { url, secretKey } = getServerSupabaseSecretEnv();

  return createSupabaseClient<Database>(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
