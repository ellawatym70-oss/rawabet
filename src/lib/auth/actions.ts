"use server";

import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/**
 * Signs out the current editorial session and redirects to /login.
 */
export async function signOutAction(): Promise<never> {
  if (process.env.RAWABET_FIREBASE_ENROLLMENT === "1") {
    const { closeEditorialTabSession } = await import("./firebase-editorial-session");
    await closeEditorialTabSession();
    const { createLegacyAuthClient } = await import("@/lib/supabase/server");
    await (await createLegacyAuthClient()).auth.signOut();
    redirect("/login");
  }
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
