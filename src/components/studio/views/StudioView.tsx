"use client";

import { useParams, usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { BrowserData } from "@/components/ui/BrowserData";
import type { StudioViewData, StudioViewName } from "@/lib/editorial/studio-views";

export function StudioViewLoading() {
  return (
    <div role="status" className="py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
      جاري تحميل بيانات غرفة التحرير…
    </div>
  );
}

export function StudioView<View extends StudioViewName>({
  view,
  articleId,
  children,
}: {
  view: View;
  articleId?: boolean;
  children: (data: StudioViewData<View>) => ReactNode;
}) {
  const pathname = usePathname();
  const queryString = useSearchParams().toString();
  const params = useParams();
  const query = new URLSearchParams(queryString);
  if (articleId && typeof params.id === "string") query.set("id", params.id);
  const nextPath = queryString ? `${pathname}?${queryString}` : pathname;

  return (
    <BrowserData<StudioViewData<View>>
      url={`/api/studio/views/${view}?${query}`}
      loading={<StudioViewLoading />}
      loginHref={`/login?next=${encodeURIComponent(nextPath)}`}
    >
      {children}
    </BrowserData>
  );
}
