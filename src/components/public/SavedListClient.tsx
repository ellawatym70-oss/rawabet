"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { BookmarkCheck, Clock, ShieldCheck, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { StateNotice } from "@/components/ui/StateNotice";
import {
  formatArabicDate,
  formatEditorialNumber,
  formatReadingTime,
  type NumeralStyle,
} from "@/lib/format/arabic";
import {
  clearAllBookmarks,
  getBookmarksServerSnapshot,
  getBookmarksSnapshot,
  removeBookmarkBySlug,
  subscribeBookmarks,
} from "@/lib/public/bookmarks";

export function SavedListClient({
  numeralStyle = "arabic_indic",
}: {
  numeralStyle?: NumeralStyle;
}) {
  const items = useSyncExternalStore(
    subscribeBookmarks,
    getBookmarksSnapshot,
    getBookmarksServerSnapshot
  );
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-hairline pb-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-[length:var(--text-caption)] font-medium text-accent-calm">
            <ShieldCheck size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>محفوظة على جهازك فقط — بلا حساب وبلا تتبع</span>
          </div>
          <h1 className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary">
            قائمة القراءة لاحقاً
          </h1>
          <p className="text-[length:var(--text-ui)] text-ink-secondary">
            مواد اخترتها لقراءتها في وقت هادئ؛ تبقى محفوظة محلياً داخل هذا المتصفح وحده.
          </p>
        </div>

        {items.length > 0 ? (
          <Button
            type="button"
            variant="secondary"
            size="public"
            onClick={() => setConfirmClearOpen(true)}
            icon={<Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />}
          >
            مسح القائمة ({formatEditorialNumber(items.length, numeralStyle)})
          </Button>
        ) : null}
      </div>

      {items.length === 0 ? (
        <StateNotice
          variant="empty"
          title="لا مواد محفوظة في قائمتك بعد"
          description="يمكنك حفظ أي خبر أو مقال أو تحقيق بالنقر على أيقونة الحفظ، لتجده هنا متى شئت العودة إليه."
          actionLabel="تصفّح الصفحة الرئيسية"
          actionHref="/"
        />
      ) : (
        <ul className="divide-y divide-border-hairline">
          {items.map((item) => (
            <li
              key={item.slug}
              className="flex flex-wrap items-start justify-between gap-4 py-5"
            >
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Badge variant="contentType" articleType={item.type} />
                  {item.kicker ? (
                    <span className="text-[length:var(--text-caption)] font-medium text-ink-secondary">
                      {item.kicker}
                    </span>
                  ) : null}
                </div>

                <h2 className="text-[length:var(--text-h3)] font-semibold leading-[var(--leading-h3)] text-ink-primary">
                  <Link
                    href={`/articles/${item.slug}`}
                    className="rounded-[var(--radius-control)] transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
                  >
                    {item.title}
                  </Link>
                </h2>

                <div className="flex flex-wrap items-center gap-4 text-[length:var(--text-meta)] text-ink-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock size={14} strokeWidth={1.5} aria-hidden="true" />
                    <span>
                      {formatReadingTime(item.readingTimeMin, numeralStyle)}
                    </span>
                  </span>
                  {item.savedAt ? (
                    <span>
                      حُفظت في {formatArabicDate(item.savedAt, numeralStyle)}
                    </span>
                  ) : null}
                </div>
              </div>

              <button
                type="button"
                aria-label={`إزالة «${item.title}» من قائمة القراءة`}
                onClick={() => removeBookmarkBySlug(item.slug)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-control)] border border-border-control bg-surface-elevated px-3.5 text-[length:var(--text-meta)] font-medium text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:border-status-danger hover:text-status-danger"
              >
                <BookmarkCheck size={15} strokeWidth={1.5} aria-hidden="true" />
                <span>إزالة</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={confirmClearOpen}
        onOpenChange={setConfirmClearOpen}
        title="تأكيد مسح قائمة القراءة"
        description="ستُزال جميع الروابط المحفوظة محلياً من هذا المتصفح دون التأثير على أي محتوى في المنصة."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="public"
              onClick={() => setConfirmClearOpen(false)}
            >
              إلغاء
            </Button>
            <Button
              type="button"
              variant="danger"
              destructiveConfirm
              size="public"
              onClick={() => {
                clearAllBookmarks();
                setConfirmClearOpen(false);
              }}
            >
              مسح القائمة
            </Button>
          </div>
        }
      >
        <p className="text-[length:var(--text-meta)] text-ink-secondary">
          هل تريد إزالة جميع العناصر ({formatEditorialNumber(items.length, numeralStyle)})؟
        </p>
      </Modal>
    </div>
  );
}
