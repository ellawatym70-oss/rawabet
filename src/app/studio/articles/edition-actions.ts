"use server";

import { z } from "zod";
import { getCurrentEditorialUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function openArticleEditingCopy(id: string) {
  const article = z.uuid().safeParse(id);
  const profile = await getCurrentEditorialUser();
  if (!article.success || !profile?.is_active || !["admin", "editor_in_chief", "editor"].includes(profile.role)) {
    return { error: "فتح نسخة تعديل متاح للمحررين فقط." };
  }
  const { data, error } = await (await createClient()).rpc("open_article_editing_copy", { target_id: article.data });
  return error || !data ? { error: "تعذّر فتح نسخة التعديل لهذه المادة." } : { id: data };
}
