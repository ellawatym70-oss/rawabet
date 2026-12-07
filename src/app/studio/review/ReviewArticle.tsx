"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { transitionArticleStatusAction } from "@/app/studio/articles/workflow-actions";
import { ArticleReader } from "@/components/public/article/ArticleReaderClient";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import type { PublicArticleDetail } from "@/lib/public/article-queries";
import { returnReviewArticleAction } from "./actions";

export function ReviewArticle({ article, version, visit, onBack, onExit, onDecision }: {
  article: PublicArticleDetail;
  version: number;
  visit: string;
  onBack: () => void;
  onExit: () => void;
  onDecision: (message: string) => void;
}) {
  const [decision, setDecision] = useState<"scheduled" | "published" | "reject" | null>(null);
  const [error, setError] = useState<string>();
  const [comment, setComment] = useState("");
  const [pending, startTransition] = useTransition();

  function apply(form: FormData) {
    setError(undefined);
    startTransition(async () => {
      try {
        if (decision === "reject") {
          const result = await returnReviewArticleAction(visit, {
            id: article.id, version, comment: String(form.get("comment") ?? ""),
          });
          if (result.error) setError(result.error);
          else onDecision("أُعيدت المادة للمحرر مع تعليقك.");
          return;
        }
        if (!decision) return;
        const scheduledTime = decision === "scheduled" ? new Date(String(form.get("schedule") ?? "")) : null;
        if (scheduledTime && !Number.isFinite(scheduledTime.getTime())) {
          setError("اختر تاريخ ووقت النشر.");
          return;
        }
        const result = await transitionArticleStatusAction({
          articleId: article.id, expectedVersion: version, nextStatus: decision,
          scheduledAt: scheduledTime?.toISOString(), reviewPin: String(form.get("pin") ?? ""),
        });
        if (!result.ok) setError(result.error ?? "تعذّر حفظ القرار.");
        else onDecision(decision === "published" ? "نُشرت المادة." : "تمت جدولة المادة.");
      } catch {
        setError("تعذّر الاتصال. افتح أحدث نسخة للتحقق من حالة المادة.");
      }
    });
  }

  return (
    <>
      <Button variant="secondary" size="studio" className="self-start" onClick={onBack}>العودة إلى قائمة المراجعة</Button>
      <ArticleReader article={article} numeralStyle="arabic_indic" preview />
      <div className="mx-auto flex w-full max-w-prose flex-col gap-[var(--space-4)] border-t border-border-hairline py-[var(--space-6)]">
        <div className="flex flex-wrap items-center gap-[var(--space-3)]">
          <Button variant="secondary" size="studio" disabled={pending} onClick={() => { setError(undefined); setDecision("scheduled"); }}>جدولة</Button>
          <Button variant="primary" size="studio" disabled={pending} onClick={() => { setError(undefined); setDecision("published"); }}>نشر الآن</Button>
          <Button variant="secondary" size="studio" disabled={pending} onClick={() => { setError(undefined); setDecision("reject"); }}>رفض</Button>
          <Link className="underline" href={`/studio/articles/${article.id}`} onClick={onExit}>تعديل</Link>
        </div>
        {decision && (
          <form key={decision} action={apply} className="flex flex-col gap-[var(--space-3)]">
            {decision === "reject" ? (
              <FormField htmlFor="review-comment" label="التعديلات المطلوبة" required>
                <Textarea id="review-comment" name="comment" rows={4} minLength={5} maxLength={2000}
                  value={comment} onChange={(event) => setComment(event.target.value)} required />
              </FormField>
            ) : (
              <>
                {decision === "scheduled" && (
                  <FormField htmlFor="review-schedule" label="تاريخ ووقت النشر" hint={Intl.DateTimeFormat().resolvedOptions().timeZone} required>
                    <Input id="review-schedule" name="schedule" type="datetime-local" required />
                  </FormField>
                )}
                <FormField htmlFor="review-decision-pin" label="رمز المراجعة" required>
                  <Input id="review-decision-pin" name="pin" type="password" inputMode="numeric" maxLength={8} required />
                </FormField>
              </>
            )}
            {error && <p role="alert" className="text-status-danger">{error}</p>}
            <div className="flex gap-[var(--space-3)]">
              <Button type="submit" size="studio" variant="primary" loading={pending}>
                {decision === "reject" ? "إرجاع المادة مع التعليق" : decision === "scheduled" ? "تأكيد الجدولة" : "تأكيد النشر"}
              </Button>
              <Button type="button" size="studio" variant="ghost" disabled={pending} onClick={() => setDecision(null)}>إلغاء</Button>
            </div>
          </form>
        )}
      </div>
    </>
  );
}
