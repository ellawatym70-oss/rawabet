import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getPublicSupabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Cookie-less anonymous Supabase client safe for Next.js 16 `'use cache'`
 * scopes and public Read-mode pages. Strictly governed by `anon` Postgres RLS.
 */
export function createPublicClient() {
  const { url, publishableKey } = getPublicSupabaseEnv();

  return createSupabaseClient<Database>(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
