"use server";

import { canPublishOrSchedule } from "@/lib/auth/rbac";
import { verifyReviewAuthorization } from "@/lib/auth/review-authorization";
import { getCurrentEditorialUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createReviewVisit, isReviewVisitActive } from "@/lib/auth/review-visit";
import { loadReviewReaderArticle } from "@/lib/public/article-queries";
import { revalidatePath } from "next/cache";
import { z } from "zod";

export interface ReviewQueueState {
  error?: string;
  articles?: { id: string; title: string }[];
  visit?: string;
}

export async function openReviewQueueAction(pin: string): Promise<ReviewQueueState> {
  const profile = await getCurrentEditorialUser();
  if (!profile || !canPublishOrSchedule(profile)) {
    return { error: "قسم المراجعة متاح لرئيس التحرير فقط." };
  }
  const authorization = await verifyReviewAuthorization(profile, typeof pin === "string" ? pin : undefined);
  if (!authorization.ok) return { error: authorization.error };

  const { data, error } = await (await createClient()).from("articles")
    .select("id, title")
    .eq("status", "in_review")
    .is("trashed_at", null)
    .order("updated_at", { ascending: false })
    .limit(100);
  return error ? { error: "تعذّر تحميل قائمة المراجعة." }
    : { articles: data ?? [], visit: createReviewVisit(profile.id, authorization.digest) };
}

async function getReviewVisitor(visit: string) {
  const profile = await getCurrentEditorialUser();
  if (!profile || !canPublishOrSchedule(profile) || typeof visit !== "string" ||
    !/^\d{13}\.[a-f0-9]{64}$/.test(visit)) return null;
  const { data, error } = await createAdminClient().rpc("read_review_pin_digest", { actor_id: profile.id });
  return !error && data && isReviewVisitActive(profile.id, visit, data) ? profile : null;
}

export async function loadReviewPreviewAction(visit: string, id: string) {
  if (!await getReviewVisitor(visit)) return { error: "أعد فتح قسم المراجعة بالرمز." };
  if (!z.uuid().safeParse(id).success) return { error: "معرّف المادة غير صالح." };
  const preview = await loadReviewReaderArticle(id);
  return preview ? { preview } : { error: "المادة لم تعد قيد المراجعة. أعد فتح القسم لتحديث القائمة." };
}

const returnSchema = z.object({
  id: z.uuid(), version: z.number().int().positive(), comment: z.string().trim().min(5).max(2000),
});

export async function returnReviewArticleAction(visit: string, input: z.input<typeof returnSchema>) {
  const profile = await getReviewVisitor(visit);
  if (!profile) return { error: "أعد فتح قسم المراجعة بالرمز." };
  const result = returnSchema.safeParse(input);
  if (!result.success) return { error: "اكتب التعديلات المطلوبة في تعليق من ٥ إلى ٢٠٠٠ حرف." };
  const { id, version, comment } = result.data;
  const { data, error } = await createAdminClient().rpc("return_article_from_review", {
    actor_id: profile.id, target_article_id: id, expected_version: version, review_comment: comment,
  });
  if (error) return { error: "تعذّر حفظ التعليق. تظل المادة قيد المراجعة." };
  if (!data) return { error: "تغيّرت المادة أثناء المراجعة. افتح أحدث نسخة قبل إرجاعها." };
  revalidatePath("/studio");
  revalidatePath("/studio/articles");
  revalidatePath(`/studio/articles/${id}`);
  return { ok: true };
}
