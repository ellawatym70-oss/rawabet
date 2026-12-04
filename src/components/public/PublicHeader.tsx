"use client";

import { BrandMark } from "@/components/brand/BrandMark";
import { usePublicChrome } from "./PublicChrome";
import { PublicHeaderClient } from "./PublicHeaderClient";

function PublicHeaderFallback() {
  return (
    <header className="sticky top-0 z-30 border-b-[length:var(--nav-divider-width)] border-border-strong bg-surface-canvas">
      <div
        className="mx-auto flex w-full items-center px-4"
        style={{
          maxWidth: "var(--container-wide)",
          minHeight: "var(--nav-height)",
        }}
      >
        <BrandMark size={28} withWordmark decorative />
      </div>
    </header>
  );
}

export function PublicHeader() {
  const chrome = usePublicChrome();
  if (!chrome) return <PublicHeaderFallback />;
  const { nav, settings } = chrome;

  return (
    <PublicHeaderClient
      primaryItems={nav.primaryItems}
      overflowItems={nav.overflowItems}
      siteNameAr={settings.siteNameAr}
      numeralStyle={settings.numeralStyle.article}
    />
  );
}
