"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { restoreTrashedArticleAction } from "@/app/studio/articles/actions";
import { StudioView } from "@/components/studio/views/StudioView";
import { useRefreshBrowserData } from "@/components/ui/BrowserData";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import type { StudioViewData } from "@/lib/editorial/studio-views";

const trashPath = "/studio/articles/trash";
const deadlineFormat = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { dateStyle: "medium", timeStyle: "short" });

export function ArticleTrashScreen() {
  return <StudioView view="article-trash">{(data) => <ArticleTrash {...data} />}</StudioView>;
}

function ArticleTrash({ rows, page, hasNext, requiresMigration }: StudioViewData<"article-trash">) {
  const refresh = useRefreshBrowserData();
  const router = useRouter();
  const { pushToast } = useToast();
  const [restoring, setRestoring] = useState<string | null>(null);

  async function restore(id: string) {
    setRestoring(id);
    try {
      const result = await restoreTrashedArticleAction(id);
      if (!result.ok) {
        pushToast({ message: result.error ?? "تعذّرت استعادة المادة.", tone: "danger" });
        refresh();
        return;
      }
      pushToast({ message: "استُعيدت المادة كمسودة.", tone: "calm" });
      refresh();
      if (page > 1 && rows.length === 1 && !hasNext) router.replace(`${trashPath}?page=${page - 1}`);
    } catch {
      pushToast({ message: "تعذّر الاتصال. أعد محاولة الاستعادة.", tone: "danger" });
    } finally {
      setRestoring(null);
    }
  }

  return (
    <div className="space-y-[var(--space-6)]">
      <header className="space-y-[var(--space-2)]">
        <Link href="/studio/articles" className="text-[length:var(--text-meta)] text-accent-primary underline underline-offset-4">المواد التحريرية</Link>
        <h1 className="text-[length:var(--text-h2)] font-semibold text-ink-primary">سلة المهملات</h1>
        <p className="text-[length:var(--text-meta)] text-ink-secondary">تستعيد المادة كمسودة خلال 30 يومًا. بعد انتهاء المهلة، تُحذف نهائيًا.</p>
      </header>

      {requiresMigration ? (
        <p role="status" className="rounded-[var(--radius-callout)] border border-status-warning bg-surface-subtle p-[var(--space-4)] text-[length:var(--text-meta)] text-ink-primary">
          تحتاج سلة المهملات إلى تطبيق ترحيلها في قاعدة البيانات قبل نقل المواد أو استعادتها.
        </p>
      ) : rows.length ? (
        <ul className="divide-y divide-border-hairline border-y border-border-hairline">
          {rows.map(({ id, title, expires_at }) => (
            <li key={id} className="flex flex-wrap items-center justify-between gap-[var(--space-3)] py-[var(--space-4)]">
              <div className="min-w-0 space-y-[var(--space-1)]">
                <h2 className="break-words text-[length:var(--text-ui)] font-semibold"><bdi>{title}</bdi></h2>
                <p className="text-[length:var(--text-meta)] text-ink-secondary">
                  متاحة للاستعادة حتى <time dateTime={expires_at}>{deadlineFormat.format(new Date(expires_at))}</time>
                </p>
              </div>
              <Button type="button" variant="secondary" size="studio" loading={restoring === id}
                disabled={restoring !== null} onClick={() => void restore(id)}>
                استعادة كمسودة
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-y border-border-hairline py-[var(--space-4)] text-[length:var(--text-meta)] text-ink-secondary">
          {page === 1 ? "سلة المهملات فارغة." : "لا توجد مواد في هذه الصفحة."}
        </p>
      )}

      {page > 1 || hasNext ? (
        <nav aria-label="صفحات سلة المهملات" className="flex gap-[var(--space-4)] text-[length:var(--text-meta)] text-accent-primary">
          {page > 1 ? <Link className="underline underline-offset-4" href={`${trashPath}?page=${page - 1}`}>الصفحة السابقة</Link> : null}
          {hasNext ? <Link className="underline underline-offset-4" href={`${trashPath}?page=${page + 1}`}>الصفحة التالية</Link> : null}
        </nav>
      ) : null}
    </div>
  );
}
