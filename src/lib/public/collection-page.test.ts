import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../types/database.ts";
import { getCollectionArticlePage } from "./collection-page.ts";

function fixture(size: number) {
  const links = Array.from({ length: size }, (_, index) => ({
    id: `article-${String(index + 1).padStart(2, "0")}`,
    order: Math.floor(index / 2),
    status: index === 0 ? "draft" : "published",
  })).reverse();
  return createClient<Database>("https://fixture.example", "fixture-key", {
    auth: { persistSession: false },
    global: { fetch: async (input, init) => {
      const query = new URL(String(input)).searchParams;
      assert.equal(query.get("collection_id"), "eq.fixture");
      assert.equal(query.get("articles.status"), "eq.published");
      assert.match(query.get("select") ?? "", /articles!inner/);
      const published = links.filter(({ status }) => status === "published");
      const headers = { "content-range": `*/${published.length}` };
      if (init?.method === "HEAD") return new Response(null, { headers });
      assert.equal(query.get("order"), "sort_order.asc,article_id.asc");
      assert.doesNotMatch(query.get("select") ?? "", /content_json|content_text/);
      const offset = Number(query.get("offset"));
      const limit = Number(query.get("limit"));
      assert.ok(limit <= 12);
      const items = published.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
      return Response.json(items.slice(offset, offset + limit).map(({ id }) => ({ articles: { id } })), { headers });
    } },
  });
}

test("page two follows editorial order, breaks ties consistently and excludes drafts", async () => {
  const client = fixture(16);
  const first = await getCollectionArticlePage(client, "fixture", 1);
  const second = await getCollectionArticlePage(client, "fixture", 2);
  assert.deepEqual(first.rows.map(({ id }) => id), Array.from({ length: 12 }, (_, i) => `article-${String(i + 2).padStart(2, "0")}`));
  assert.deepEqual(second.rows.map(({ id }) => id), ["article-14", "article-15", "article-16"]);
  assert.equal(second.offset, 12);
  assert.equal(second.totalCount, 15);
  assert.equal(second.totalPages, 2);
});

test("an empty collection stays on page one, and a page beyond the end returns the last page", async () => {
  assert.deepEqual(await getCollectionArticlePage(fixture(1), "fixture", 2), {
    rows: [], page: 1, offset: 0, totalCount: 0, totalPages: 1,
  });
  const last = await getCollectionArticlePage(fixture(16), "fixture", 999);
  assert.equal(last.page, 2);
  assert.equal(last.rows[0]?.id, "article-14");
});
