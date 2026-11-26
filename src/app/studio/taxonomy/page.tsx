import { Suspense } from "react";
import {
  TaxonomyManagerClient,
  type FrontpageSlotData,
  type PublishedArticleOption,
  type SlotKey,
  type StudioCollectionItem,
} from "@/components/studio/taxonomy/TaxonomyManagerClient";
import type { EditorialArticleType } from "@/components/ui/Badge";
import { StateNotice } from "@/components/ui/StateNotice";
import { requireRole } from "@/lib/auth/session";
import type { MediaAssetRow } from "@/lib/editorial/types";
import { createClient } from "@/lib/supabase/server";

async function StudioTaxonomyLoader() {
  const auth = await requireRole(["admin", "editor_in_chief"], "/studio/taxonomy");

  if (auth.status === "inactive") {
    return null;
  }

  if (auth.status === "forbidden") {
    return (
      <StateNotice
        variant="error"
        title="ليست لديك صلاحية إدارة الصفحة الأولى والتصنيفات"
        description="تنسيق الصفحة الأولى والملفات والمحاور متاح لرئيس التحرير ومدير النظام فقط."
        actionLabel="العودة إلى اليوم"
        actionHref="/studio"
      />
    );
  }

  const supabase = await createClient();

  const [
    slotsRes,
    articlesRes,
    collectionsRes,
    collectionItemsRes,
    axesRes,
    anglesRes,
    tagsRes,
  ] = await Promise.all([
    supabase
      .from("frontpage_slots")
      .select("slot_key, article_id, collection_id, updated_at"),
    supabase
      .from("articles")
      .select("id, title, slug, type, published_at")
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(150),
    supabase
      .from("collections")
      .select(
        "id, title, slug, intro, status, cover_media_id, updated_at, media:cover_media_id(id, storage_path, mime_type, width, height, size_bytes, alt_text, caption, credit, created_at)"
      )
      .order("updated_at", { ascending: false }),
    supabase
      .from("collection_items")
      .select("collection_id, article_id, sort_order")
      .order("sort_order", { ascending: true }),
    supabase
      .from("axes")
      .select("id, name, slug, description, sort_order")
      .order("sort_order", { ascending: true }),
    supabase
      .from("angles")
      .select("id, name, slug, sort_order")
      .order("sort_order", { ascending: true }),
    supabase.from("tags").select("id, name, slug").order("name", { ascending: true }),
  ]);

  const itemsByCollection = new Map<string, string[]>();
  for (const row of collectionItemsRes.data ?? []) {
    const existing = itemsByCollection.get(row.collection_id) ?? [];
    existing.push(row.article_id);
    itemsByCollection.set(row.collection_id, existing);
  }

  const initialSlots: FrontpageSlotData[] = (slotsRes.data ?? []).map((s) => ({
    slot_key: s.slot_key as SlotKey,
    article_id: s.article_id,
    collection_id: s.collection_id,
    updated_at: s.updated_at,
  }));

  const publishedArticles: PublishedArticleOption[] = (articlesRes.data ?? []).map(
    (a) => ({
      id: a.id,
      title: a.title,
      slug: a.slug,
      type: a.type as EditorialArticleType,
      published_at: a.published_at,
    })
  );

  const collections: StudioCollectionItem[] = (collectionsRes.data ?? []).map(
    (c) => {
      const rawMedia = c.media as unknown as MediaAssetRow | null;
      return {
        id: c.id,
        title: c.title,
        slug: c.slug,
        intro: c.intro,
        status: c.status,
        cover_media_id: c.cover_media_id,
        coverMedia: rawMedia ?? null,
        itemArticleIds: itemsByCollection.get(c.id) ?? [],
        updated_at: c.updated_at,
      };
    }
  );

  return (
    <TaxonomyManagerClient
      initialSlots={initialSlots}
      publishedArticles={publishedArticles}
      collections={collections}
      axes={axesRes.data ?? []}
      angles={anglesRes.data ?? []}
      tags={tagsRes.data ?? []}
    />
  );
}

export default function StudioTaxonomyPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-[length:var(--text-meta)] text-ink-muted">
          جاري تحميل منسّق الصفحة الأولى والتصنيفات…
        </div>
      }
    >
      <StudioTaxonomyLoader />
    </Suspense>
  );
}
