import { Suspense } from "react";
import { BrandMark } from "@/components/brand/BrandMark";
import {
  getPublicNavigationData,
  getPublicSiteSettings,
} from "@/lib/public/queries";
import { PublicHeaderClient } from "./PublicHeaderClient";

function PublicHeaderFallback() {
  return (
    <header className="sticky top-0 z-30 border-b border-border-hairline bg-surface-canvas">
      <div
        className="mx-auto flex w-full items-center px-4 md:px-6"
        style={{
          maxWidth: "var(--container-max)",
          minHeight: "var(--nav-height)",
        }}
      >
        <BrandMark size={30} withWordmark decorative />
      </div>
    </header>
  );
}

export async function PublicHeader() {
  const [nav, settings] = await Promise.all([
    getPublicNavigationData(),
    getPublicSiteSettings(),
  ]);

  return (
    <Suspense fallback={<PublicHeaderFallback />}>
      <PublicHeaderClient
        primaryItems={nav.primaryItems}
        overflowItems={nav.overflowItems}
        siteNameAr={settings.siteNameAr}
        numeralStyle={settings.numeralStyle.article}
      />
    </Suspense>
  );
}
