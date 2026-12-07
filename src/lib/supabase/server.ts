import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPublicSupabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Creates a request-scoped Supabase client for Server Components, Server Actions,
 * and Route Handlers using Next.js async cookies().
 */
export async function createClient() {
  if (process.env.RAWABET_FIREBASE_ENROLLMENT === "1") {
    const { getFirebaseEditorialDbSession } = await import("@/lib/auth/firebase-editorial-session");
    const firebase = await getFirebaseEditorialDbSession();
    if (firebase) return firebase.client;
  }
  return createLegacyAuthClient();
}

export async function createLegacyAuthClient() {
  const { url, publishableKey } = getPublicSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component where mutating response cookies is a no-op;
          // src/proxy.ts handles session cookie refresh on navigation requests.
        }
      },
    },
  });
}
