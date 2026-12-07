"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { StateNotice } from "./StateNotice";

interface BrowserDataProps<T> {
  url: string;
  loading: ReactNode;
  loginHref?: string;
  refreshOnFocus?: boolean;
  keepDataOnNetworkError?: boolean;
  useInitialPreload?: boolean;
  children: (data: T) => ReactNode;
}

const RefreshBrowserData = createContext<() => void>(() => {});

export function useRefreshBrowserData() {
  return useContext(RefreshBrowserData);
}

export function BrowserData<T>(props: BrowserDataProps<T>) {
  return <BrowserRequest key={props.url} {...props} />;
}

function BrowserRequest<T>({
  url, loading, loginHref, refreshOnFocus, keepDataOnNetworkError, useInitialPreload, children,
}: BrowserDataProps<T>) {
  const [attempt, setAttempt] = useState(0);
  const refresh = useCallback(() => setAttempt((previous) => previous + 1), []);
  const [state, setState] = useState<
    { status: "loading" } | { status: "ready"; data: T } | { status: "error"; code?: number }
  >({ status: "loading" });

  useEffect(() => {
    if (!refreshOnFocus) return;
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [refresh, refreshOnFocus]);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(url, {
          signal: controller.signal,
          // Public data responses are no-store. Default mode lets the first
          // fetch reuse the document's matching preload.
          cache: useInitialPreload && attempt === 0 ? "default" : "no-store",
        });
        if (!response.ok) {
          if (!controller.signal.aborted) setState({ status: "error", code: response.status });
          return;
        }
        const data = (await response.json()) as T;
        if (!controller.signal.aborted) setState({ status: "ready", data });
      } catch {
        if (!controller.signal.aborted) {
          setState((previous) =>
            keepDataOnNetworkError && previous.status === "ready" ? previous : { status: "error" },
          );
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [url, attempt, keepDataOnNetworkError, useInitialPreload]);

  if (state.status === "ready") {
    return <RefreshBrowserData.Provider value={refresh}>{children(state.data)}</RefreshBrowserData.Provider>;
  }
  if (state.status === "loading") return loading;

  if (state.code === 401 && loginHref) {
    return (
      <StateNotice variant="error" title="انتهت جلسة الدخول" description="سجّل دخولك للعودة إلى هذه الصفحة." actionLabel="تسجيل الدخول" actionHref={loginHref} />
    );
  }
  if (state.code === 403) {
    return <StateNotice variant="error" title="لا توجد صلاحية كافية" description="هذه الصفحة غير متاحة لدورك الحالي." />;
  }
  if (state.code === 404) {
    return <StateNotice variant="empty" title="الصفحة غير موجودة" description="تحقّق من الرابط ثم حاول مجددًا." />;
  }
  return (
    <StateNotice
      variant="error"
      title="تعذّر تحميل البيانات"
      description="تحقّق من الاتصال ثم أعد المحاولة."
      actionLabel="أعد المحاولة"
      onAction={() => {
        setState({ status: "loading" });
        refresh();
      }}
    />
  );
}
