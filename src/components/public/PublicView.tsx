"use client";

import { LoadingLayout } from "@/components/ui/LoadingLayout";

import { useParams, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { BrowserData } from "@/components/ui/BrowserData";
import type { PublicView as ViewName, PublicViewData } from "@/lib/public/view-loaders";

export function PublicViewLoading() {
  return (
    <div className="mx-auto max-w-[var(--container-wide)] px-4 py-6">
      <LoadingLayout label="جاري تحميل الصفحة…" media />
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
      useInitialPreload={!filters && (view === "feed" || (view === "section" && typeof slug === "string"))}
      refreshOnFocus
    >
      {children}
    </BrowserData>
  );
}
