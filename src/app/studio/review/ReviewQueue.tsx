"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { loadReviewPreviewAction, openReviewQueueAction, type ReviewQueueState } from "./actions";
import { ReviewArticle } from "./ReviewArticle";

export function ReviewQueue() {
  const [state, setState] = useState<ReviewQueueState>({});
  const [pending, startTransition] = useTransition();
  const visit = useRef(0);
  const [selected, setSelected] = useState<Awaited<ReturnType<typeof loadReviewPreviewAction>>["preview"]>();
  const [notice, setNotice] = useState<string>();
  const lock = useCallback(() => {
    visit.current += 1;
    setState({});
    setSelected(undefined);
    setNotice(undefined);
  }, []);

  useLayoutEffect(() => {
    window.addEventListener("pagehide", lock);
    window.addEventListener("pageshow", lock);
    return () => {
      window.removeEventListener("pagehide", lock);
      window.removeEventListener("pageshow", lock);
      // Cache Components preserve the queue state when client navigation hides this route.
      lock();
    };
  }, [lock]);

  const unlocked = Boolean(state.articles);
  useEffect(() => {
    if (!unlocked) return;
    const timeout = window.setTimeout(lock, 15 * 60_000);
    return () => window.clearTimeout(timeout);
  }, [lock, unlocked]);

  if (state.articles && state.visit && selected) {
    const currentVisit = visit.current;
    return <ReviewArticle article={selected.article} version={selected.version} visit={state.visit}
      onBack={() => setSelected(undefined)}
      onExit={lock}
      onDecision={(message) => {
        if (visit.current !== currentVisit) return;
        setState({ ...state, articles: state.articles?.filter((row) => row.id !== selected.article.id) });
        setSelected(undefined);
        setNotice(message);
      }} />;
  }

  if (state.articles && state.visit) {
    return (
      <div className="flex flex-col gap-[var(--space-4)]">
        <Button variant="secondary" size="studio" className="self-start" onClick={lock}>قفل قسم المراجعة</Button>
        {notice && <p role="status">{notice}</p>}
        {state.error && <p role="alert" className="text-status-danger">{state.error}</p>}
        {state.articles.length ? (
          <ul className="divide-y divide-border-hairline">
            {state.articles.map((article) => (
              <li key={article.id} className="flex flex-wrap items-center justify-between gap-[var(--space-3)] py-[var(--space-3)]">
                <span>{article.title}</span>
                <Button size="studio" variant="secondary" disabled={pending} onClick={() => {
                  const currentVisit = visit.current;
                  startTransition(async () => {
                    const result = await loadReviewPreviewAction(state.visit!, article.id);
                    if (visit.current !== currentVisit) return;
                    if (result.preview) setSelected(result.preview);
                    else setState((current) => ({ ...current, error: result.error }));
                  });
                }}>اضغط للمراجعة</Button>
              </li>
            ))}
          </ul>
        ) : <p>لا توجد مواد قيد المراجعة حاليًا.</p>}
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-[var(--space-4)]" action={(form) => {
      const currentVisit = visit.current;
      startTransition(async () => {
        const result = await openReviewQueueAction(String(form.get("pin") ?? ""));
        if (visit.current === currentVisit) setState(result);
      });
    }}>
      <FormField htmlFor="review-queue-pin" label="رمز المراجعة" required>
        <Input id="review-queue-pin" name="pin" type="password" inputMode="numeric" maxLength={8} density="studio" required />
      </FormField>
      {state.error && <p role="alert" className="text-status-danger">{state.error}</p>}
      <div className="flex flex-wrap items-center gap-[var(--space-4)]">
        <Button type="submit" variant="primary" size="studio" loading={pending}>فتح قسم المراجعة</Button>
        <Link href="/studio/review/setup" className="underline">إعداد رمز المراجعة</Link>
      </div>
    </form>
  );
}
