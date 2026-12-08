"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { buildPublicNavigation } from "@/lib/format/arabic";
import { usePublicChrome } from "./PublicChrome";
import { PublicHeaderClient, type PublicHeaderClientProps } from "./PublicHeaderClient";

const fixedNavigation = buildPublicNavigation({ story: 0, interview: 0, data_report: 0, collections: 0 });

export function PublicHeader() {
  const chrome = usePublicChrome();
  const nav = chrome?.nav ?? fixedNavigation;

  const props: PublicHeaderClientProps = {
    ...nav,
    siteNameAr: chrome?.settings.siteNameAr ?? "روابط",
    numeralStyle: chrome?.settings.numeralStyle.article ?? "arabic_indic",
  };

  return (
    <Suspense fallback={<PublicHeaderClient {...props} />}>
      <HeaderWithActiveLink {...props} />
    </Suspense>
  );
}

function HeaderWithActiveLink(props: PublicHeaderClientProps) {
  const pathname = usePathname();
  return <PublicHeaderClient {...props} pathname={pathname} />;
}
