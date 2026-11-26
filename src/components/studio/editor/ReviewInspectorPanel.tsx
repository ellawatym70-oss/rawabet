"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  History,
  MessageSquarePlus,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { Badge, type EditorialArticleStatus } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Textarea } from "@/components/ui/Textarea";
import type { PublishChecklistResult } from "@/lib/editorial/publish-gate";
import type {
  ArticleRevisionItem,
  ReviewNoteItem,
  ReviewNoteStatus,
} from "@/lib/editorial/types";

export interface ReviewInspectorPanelProps {
  articleId: string | null;
  status: EditorialArticleStatus;
  editable: boolean;
  factsReviewed: boolean;
  factsReviewedAt: string | null;
  canToggleFactsReviewed: boolean;
  togglingFacts: boolean;
  onToggleFactsReviewed: (next: boolean) => void;
  checklist: PublishChecklistResult;
  reviewNotes: ReviewNoteItem[];
  submittingNote: boolean;
  onAddReviewNote: (body: string) => Promise<boolean>;
  onUpdateReviewNoteStatus: (
    noteId: string,
    nextStatus: "resolved" | "dismissed"
  ) => Promise<void>;
  revisions: ArticleRevisionItem[];
  restoringRevisionId: string | null;
  onRestoreRevision: (revisionId: string) => Promise<void>;
}

const NOTE_STATUS_LABELS: Record<ReviewNoteStatus, string> = {
  open: "مفتوحة",
  resolved: "تمت معالجتها",
  dismissed: "مستبعدة",
};

function formatArabicDateTime(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("ar-EG", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ReviewInspectorPanel({
  articleId,
  status,
  editable,
  factsReviewed,
  factsReviewedAt,
  canToggleFactsReviewed,
  togglingFacts,
  onToggleFactsReviewed,
  checklist,
  reviewNotes,
  submittingNote,
  onAddReviewNote,
  onUpdateReviewNoteStatus,
  revisions,
  restoringRevisionId,
  onRestoreRevision,
}: ReviewInspectorPanelProps) {
  const [noteDraft, setNoteDraft] = useState("");
  const [updatingNoteId, setUpdatingNoteId] = useState<string | null>(null);

  const requiredPassedCount = checklist.items.filter(
    (item) => item.required && item.passed
  ).length;
  const requiredTotalCount = checklist.items.filter(
    (item) => item.required
  ).length;

  async function handleSubmitNote(e: React.FormEvent) {
    e.preventDefault();
    const clean = noteDraft.trim();
    if (!clean) return;
    const ok = await onAddReviewNote(clean);
    if (ok) {
      setNoteDraft("");
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. Pre-Publish Quality Gate Checklist */}
      <section aria-labelledby="quality-gate-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            id="quality-gate-heading"
            className="text-[length:var(--text-meta)] font-semibold text-ink-primary"
          >
            بوابة الجودة قبل النشر
          </h3>
          <span
            className={`inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border px-2.5 py-0.5 text-[length:var(--text-caption)] font-medium [font-variant-numeric:tabular-nums] ${
              checklist.canPublish
                ? "border-accent-calm text-accent-calm bg-surface-subtle"
                : "border-status-warning text-status-warning bg-surface-subtle"
            }`}
          >
            {checklist.canPublish ? (
              <CheckCircle2 size={13} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <AlertCircle size={13} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>
              {checklist.canPublish
                ? "جاهزة للنشر"
                : `مكتمل ${requiredPassedCount} من ${requiredTotalCount}`}
            </span>
          </span>
        </div>

        <ul className="space-y-2">
          {checklist.items.map((item) => (
            <li
              key={item.key}
              className="flex items-start justify-between gap-3 rounded-[var(--radius-control)] border border-border-hairline bg-surface-subtle px-3 py-2.5"
            >
              <div className="flex items-start gap-2.5">
                {item.passed ? (
                  <CheckCircle2
                    size={16}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0 text-accent-calm"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertCircle
                    size={16}
                    strokeWidth={1.75}
                    className={`mt-0.5 shrink-0 ${
                      item.required ? "text-status-warning" : "text-ink-muted"
                    }`}
                    aria-hidden="true"
                  />
                )}
                <div className="space-y-0.5">
                  <p className="text-[length:var(--text-caption)] font-medium text-ink-primary">
                    {item.label}
                  </p>
                  {!item.passed && item.hint ? (
                    <p className="text-[length:var(--text-caption)] text-ink-secondary">
                      {item.hint}
                    </p>
                  ) : null}
                </div>
              </div>

              <span className="shrink-0 text-[length:var(--text-caption)] font-medium text-ink-muted">
                {item.passed
                  ? "مكتمل"
                  : item.required
                    ? "مطلوب"
                    : "اختياري"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* 2. Fact-Checking Attribution */}
      <section
        aria-labelledby="fact-check-heading"
        className="space-y-3 border-t border-border-hairline pt-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck
              size={16}
              strokeWidth={1.5}
              className="text-ink-secondary"
              aria-hidden="true"
            />
            <h3
              id="fact-check-heading"
              className="text-[length:var(--text-meta)] font-semibold text-ink-primary"
            >
              اعتماد تدقيق الحقائق
            </h3>
          </div>
          <Badge variant="status" status={status} />
        </div>

        <div className="rounded-[var(--radius-control)] border border-border-hairline bg-surface-subtle p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 text-[length:var(--text-caption)] font-medium ${
                factsReviewed ? "text-accent-calm" : "text-status-warning"
              }`}
            >
              {factsReviewed ? (
                <CheckCircle2 size={15} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <AlertCircle size={15} strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>
                {factsReviewed
                  ? "تم تدقيق الحقائق والمصادر"
                  : "بانتظار اعتماد مدقّق الحقائق"}
              </span>
            </span>

            {factsReviewed && factsReviewedAt ? (
              <span className="text-[length:var(--text-caption)] text-ink-muted">
                {formatArabicDateTime(factsReviewedAt)}
              </span>
            ) : null}
          </div>

          {canToggleFactsReviewed ? (
            <Button
              type="button"
              variant={factsReviewed ? "secondary" : "primary"}
              size="compact"
              loading={togglingFacts}
              disabled={!articleId}
              disabledReason={
                !articleId
                  ? "احفظ المسودة أولاً قبل اعتماد تدقيق الحقائق."
                  : undefined
              }
              onClick={() => onToggleFactsReviewed(!factsReviewed)}
              icon={<ShieldCheck size={14} strokeWidth={1.5} aria-hidden="true" />}
            >
              {factsReviewed
                ? "إلغاء اعتماد تدقيق الحقائق"
                : "اعتماد تدقيق الحقائق"}
            </Button>
          ) : (
            <p className="text-[length:var(--text-caption)] text-ink-muted">
              اعتماد تدقيق الحقائق متاح للمحررين وأصحاب صلاحية التدقيق فقط.
            </p>
          )}
        </div>
      </section>

      {/* 3. Editorial Review Notes */}
      <section
        aria-labelledby="review-notes-heading"
        className="space-y-3 border-t border-border-hairline pt-4"
      >
        <div className="flex items-center gap-2">
          <MessageSquarePlus
            size={16}
            strokeWidth={1.5}
            className="text-ink-secondary"
            aria-hidden="true"
          />
          <h3
            id="review-notes-heading"
            className="text-[length:var(--text-meta)] font-semibold text-ink-primary"
          >
            ملاحظات المراجعة التحريرية
          </h3>
        </div>

        {!articleId ? (
          <p className="rounded-[var(--radius-control)] border border-border-hairline bg-surface-subtle p-3 text-[length:var(--text-caption)] text-ink-muted">
            احفظ المسودة أولاً لتتمكّن من إضافة ملاحظات المراجعة والاطلاع على سجل النسخ.
          </p>
        ) : (
          <>
            <form onSubmit={handleSubmitNote} className="space-y-2.5">
              <FormField htmlFor="new-review-note" label="إضافة ملاحظة جديدة">
                <Textarea
                  id="new-review-note"
                  density="studio"
                  rows={2}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="اكتب ملاحظة واضحة للكاتب أو المدقّق حول فقرة أو مصدر..."
                />
              </FormField>
              <Button
                type="submit"
                variant="secondary"
                size="compact"
                loading={submittingNote}
                disabled={noteDraft.trim().length < 2}
              >
                إرسال الملاحظة
              </Button>
            </form>

            {reviewNotes.length === 0 ? (
              <p className="text-[length:var(--text-caption)] text-ink-muted">
                لا توجد ملاحظات مراجعة حتى الآن.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {reviewNotes.map((note) => (
                  <li
                    key={note.id}
                    className="space-y-2 rounded-[var(--radius-control)] border border-border-hairline bg-surface-subtle p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[length:var(--text-caption)]">
                      <span className="font-semibold text-ink-primary">
                        {note.author_name}
                      </span>
                      <div className="flex items-center gap-2 text-ink-muted">
                        <span
                          className={
                            note.status === "open"
                              ? "text-status-warning font-medium"
                              : note.status === "resolved"
                                ? "text-accent-calm font-medium"
                                : "text-ink-muted"
                          }
                        >
                          {NOTE_STATUS_LABELS[note.status]}
                        </span>
                        <span>·</span>
                        <span>{formatArabicDateTime(note.created_at)}</span>
                      </div>
                    </div>

                    <p className="whitespace-pre-wrap text-[length:var(--text-caption)] leading-[1.6] text-ink-primary">
                      {note.body}
                    </p>

                    {note.status === "open" ? (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button
                          type="button"
                          variant="secondary"
                          size="compact"
                          loading={updatingNoteId === `${note.id}:resolved`}
                          onClick={async () => {
                            setUpdatingNoteId(`${note.id}:resolved`);
                            await onUpdateReviewNoteStatus(note.id, "resolved");
                            setUpdatingNoteId(null);
                          }}
                        >
                          تمت المعالجة
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="compact"
                          loading={updatingNoteId === `${note.id}:dismissed`}
                          onClick={async () => {
                            setUpdatingNoteId(`${note.id}:dismissed`);
                            await onUpdateReviewNoteStatus(note.id, "dismissed");
                            setUpdatingNoteId(null);
                          }}
                        >
                          استبعاد
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      {/* 4. Revision History & Public Corrections */}
      <section
        aria-labelledby="revisions-heading"
        className="space-y-3 border-t border-border-hairline pt-4"
      >
        <div className="flex items-center gap-2">
          <History
            size={16}
            strokeWidth={1.5}
            className="text-ink-secondary"
            aria-hidden="true"
          />
          <h3
            id="revisions-heading"
            className="text-[length:var(--text-meta)] font-semibold text-ink-primary"
          >
            سجل النسخ والتصحيحات
          </h3>
        </div>

        {revisions.length === 0 ? (
          <p className="text-[length:var(--text-caption)] text-ink-muted">
            تُحفظ لقطات النسخ تلقائياً عند التقديم للمراجعة أو النشر أو تسجيل تصحيح منشور.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {revisions.map((rev) => (
              <li
                key={rev.id}
                className="space-y-2 rounded-[var(--radius-control)] border border-border-hairline bg-surface-subtle p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[length:var(--text-caption)]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-ink-primary [font-variant-numeric:tabular-nums]">
                      <bdi>v{rev.version}</bdi>
                    </span>
                    <span className="text-ink-secondary">{rev.editor_name}</span>
                    {rev.is_public_correction ? (
                      <span className="inline-flex items-center rounded-[var(--radius-pill)] border border-status-warning bg-surface-elevated px-2 py-0.5 text-[length:var(--text-caption)] font-medium text-status-warning">
                        تصحيح منشور
                      </span>
                    ) : null}
                  </div>
                  <span className="text-ink-muted">
                    {formatArabicDateTime(rev.created_at)}
                  </span>
                </div>

                {rev.change_summary ? (
                  <p className="text-[length:var(--text-caption)] text-ink-secondary">
                    {rev.change_summary}
                  </p>
                ) : null}

                {editable && articleId ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="compact"
                    loading={restoringRevisionId === rev.id}
                    onClick={() => onRestoreRevision(rev.id)}
                    icon={<RotateCcw size={13} strokeWidth={1.5} aria-hidden="true" />}
                  >
                    استعادة هذه النسخة
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
