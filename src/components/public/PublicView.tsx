"use client";

import { useParams, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { BrowserData } from "@/components/ui/BrowserData";
import type { PublicView as ViewName, PublicViewData } from "@/lib/public/view-loaders";

export function PublicViewLoading() {
  return (
    <div role="status" className="mx-auto max-w-[var(--container-max)] px-4 py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
      جاري تحميل الصفحة…
    </div>
  );
}

export function PublicView<View extends ViewName>({
  view,
  slugParam,
  children,
}: {
  view: View;
  slugParam?: "slug" | "section";
  children: (data: PublicViewData<View>) => ReactNode;
}) {
  const params = useParams();
  const filters = useSearchParams().toString();
  const query = new URLSearchParams(filters);
  const slug = slugParam && params[slugParam];
  if (typeof slug === "string") query.set("slug", slug);
  const suffix = query.size ? `?${query}` : "";

  return (
    <BrowserData<PublicViewData<View>>
      url={`/api/public/views/${view}${suffix}`}
      loading={<PublicViewLoading />}
      useInitialPreload={!filters && (view === "frontpage" || (view === "section" && typeof slug === "string"))}
      refreshOnFocus
    >
      {children}
    </BrowserData>
  );
}
