import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../types/database.ts";
import { purgeDemoContent, seedDemoContent } from "./demo-content.ts";
import { DEMO_ARTICLE_BLUEPRINTS, DEMO_COLLECTION_BLUEPRINT } from "./demo-seed.ts";

const knownCover = `demo/${DEMO_ARTICLE_BLUEPRINTS[0]!.slug}.png`;

function fixture() {
  const articles: { id: string; slug: string; is_demo: boolean; cover_media_id?: string }[] =
    DEMO_ARTICLE_BLUEPRINTS.map((article) => ({
    id: article.slug,
    slug: article.slug,
    is_demo: true,
  }));
  articles.push({ id: "ordinary", slug: "ordinary", is_demo: false });
  const collections: { id: string; slug: string; is_demo: boolean }[] = [];
  const items = new Map<string, { collection_id: string; article_id: string; sort_order: number }>();
  const media = [
    { id: "demo-media", storage_path: knownCover, is_demo: true },
    { id: "ordinary-media", storage_path: "demo/unrelated.png", is_demo: false },
  ];
  const objects = new Set([knownCover, "demo/unrelated.png"]);
  const failures = new Set<string>();

  const client = createClient<Database>("https://rawabet-fixture.example", "fixture-key", {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      fetch: async (input, options) => {
        const url = new URL(String(input));
        const method = options?.method ?? "GET";
        const table = url.pathname.split("/").at(-1)!;
        const body = typeof options?.body === "string" ? JSON.parse(options.body) : null;
        const json = (data: unknown) => Response.json(data);
        const failed = () => Response.json({ message: "Fixture operation failed" }, { status: 400 });

        if (failures.has(`${method}:${table}`)) return failed();

        if (table === "article_trash_has_media" && method === "POST") {
          return json(failures.has("trashed-cover-reference"));
        }

        if (url.pathname === "/storage/v1/object/list/media") {
          if (failures.has("storage-list")) return failed();
          return json([...objects].filter((item) => item.startsWith("demo/")).map((item) => ({
            name: item.slice("demo/".length),
            id: item,
          })));
        }
        if (url.pathname === "/storage/v1/object/media" && method === "DELETE") {
          if (failures.has("storage-remove")) return failed();
          if (failures.has("storage-remove-skipped")) return json([]);
          return json(body.prefixes.filter((key: string) => objects.delete(key)).map((name: string) => ({ name })));
        }
        if (url.pathname.startsWith("/storage/v1/object/media/") && method === "POST") {
          const key = url.pathname.slice("/storage/v1/object/media/".length);
          objects.add(key);
          return json({ Key: `media/${key}`, Id: key });
        }

        const rows = { articles, collections, media }[table];
        if (rows && method === "GET") {
          const slug = url.searchParams.get("slug")?.slice(3);
          const isDemo = url.searchParams.get("is_demo");
          const storagePath = url.searchParams.get("storage_path")?.slice(3);
          const covers = url.searchParams.get("cover_media_id")?.slice(4, -1).split(",");
          const matches = rows.filter((row) => (
            (!slug || ("slug" in row && row.slug === slug)) &&
            (!storagePath || ("storage_path" in row && row.storage_path === storagePath)) &&
            (!covers || ("cover_media_id" in row && row.cover_media_id && covers.includes(row.cover_media_id))) &&
            (!isDemo || row.is_demo === (isDemo === "eq.true"))
          ));
          return json(matches);
        }
        if (rows && method === "DELETE") {
          assert.equal(url.searchParams.get("is_demo"), "eq.true");
          const id = url.searchParams.get("id");
          const removed = rows.filter((row) => row.is_demo && (!id?.startsWith("eq.") || row.id === id.slice(3)));
          for (const row of removed) rows.splice(rows.findIndex((value) => value.id === row.id), 1);
          return json(removed);
        }
        if (table === "collections" && method === "POST") {
          const row = { id: "demo-collection", slug: body.slug, is_demo: body.is_demo };
          assert.ok(!collections.some((value) => value.slug === row.slug));
          collections.push(row);
          return json(row);
        }
        if (table === "collection_items" && method === "POST") {
          for (const row of body) {
            const key = `${row.collection_id}/${row.article_id}`;
            if (!items.has(key)) items.set(key, row);
          }
          return json(null);
        }
        if (table === "media" && method === "POST") {
          const row = { id: body.storage_path, storage_path: body.storage_path, is_demo: body.is_demo };
          media.push(row);
          return json(row);
        }
        if (table === "articles" && method === "POST") {
          const row = { id: body.slug, slug: body.slug, is_demo: body.is_demo };
          articles.push(row);
          return json(row);
        }
        if (["sources", "article_authors", "article_angles"].includes(table) && method === "POST") return json(null);
        if (table === "angles" || table === "profiles" || table === "collection_items") return json([]);
        if (table === "frontpage_slots" || table === "activity_log") return json(null);
        throw new Error(`Unexpected request in fixture: ${method} ${url.pathname}`);
      },
    },
  });
  return { client, articles, collections, items, media, objects, failures };
}

test("demo cleanup keeps a cover referenced by a recoverable article", async () => {
  const data = fixture();
  data.failures.add("trashed-cover-reference");
  const result = await purgeDemoContent(data.client, "editor-fixture");
  assert.equal(result.ok, false);
  assert.ok(data.media.some(({ storage_path }) => storage_path === knownCover));
  assert.ok(data.objects.has(knownCover));
});

test("seeding completes a missing collection when all six articles already exist", async () => {
  const data = fixture();
  const result = await seedDemoContent(data.client, "editor-fixture");
  assert.equal(result.ok, true);
  assert.equal(result.seededArticles, 0);
  assert.equal(result.seededCollections, 1);
  assert.equal(data.collections[0]?.slug, DEMO_COLLECTION_BLUEPRINT.slug);
  assert.deepEqual([...data.items.values()].map((row) => row.article_id), DEMO_COLLECTION_BLUEPRINT.articleSlugs);
});

test("a first run creates six articles and covers, with one connected collection", async () => {
  const data = fixture();
  data.articles.splice(0, 6);
  data.media.splice(0, 1);
  data.objects.delete(knownCover);

  data.failures.add("POST:sources");
  assert.equal((await seedDemoContent(data.client, "editor-fixture")).ok, false);
  assert.deepEqual(data.articles.map((article) => article.slug), ["ordinary"]);
  data.failures.delete("POST:sources");

  const result = await seedDemoContent(data.client, "editor-fixture");
  assert.equal(result.ok, true);
  assert.equal(result.seededArticles, 6);
  assert.equal(data.media.filter((asset) => asset.is_demo).length, 6);
  assert.equal(data.objects.size, 7);
  assert.equal(data.collections.length, 1);
  assert.equal(data.items.size, DEMO_COLLECTION_BLUEPRINT.articleSlugs.length);
});

test("seeding reports collection membership failure and retry completes the existing collection", async () => {
  const data = fixture();
  data.failures.add("POST:collection_items");
  assert.equal((await seedDemoContent(data.client, "editor-fixture")).ok, false);
  assert.equal(data.collections.length, 1);
  assert.equal(data.items.size, 0);
  data.failures.delete("POST:collection_items");
  assert.equal((await seedDemoContent(data.client, "editor-fixture")).ok, true);
  assert.equal((await seedDemoContent(data.client, "editor-fixture")).ok, true);
  assert.equal(data.collections.length, 1);
  assert.equal(data.items.size, DEMO_COLLECTION_BLUEPRINT.articleSlugs.length);
});

test("a regular collection with the reserved slug is preserved", async () => {
  const data = fixture();
  data.collections.push({ id: "ordinary-collection", slug: DEMO_COLLECTION_BLUEPRINT.slug, is_demo: false });
  assert.equal((await seedDemoContent(data.client, "editor-fixture")).ok, false);
  assert.equal(data.items.size, 0);
  assert.equal(data.collections[0]?.is_demo, false);
});

test("a Storage listing failure leaves the database and objects intact", async () => {
  const data = fixture();
  data.failures.add("storage-list");
  assert.equal((await purgeDemoContent(data.client, "editor-fixture")).ok, false);
  assert.equal(data.articles.length, 7);
  assert.equal(data.media.length, 2);
  assert.equal(data.objects.size, 2);
});

test("a failed Storage removal preserves demo media metadata so cleanup can be retried", async () => {
  const data = fixture();
  data.failures.add("storage-remove");
  assert.equal((await purgeDemoContent(data.client, "editor-fixture")).ok, false);
  assert.ok(data.media.some((row) => row.is_demo));
  data.failures.delete("storage-remove");
  assert.equal((await purgeDemoContent(data.client, "editor-fixture")).ok, true);
  assert.deepEqual(data.articles.map((row) => row.id), ["ordinary"]);
  assert.deepEqual(data.media.map((row) => row.id), ["ordinary-media"]);
  assert.deepEqual([...data.objects], ["demo/unrelated.png"]);
});

test("cleanup can recover a known orphaned demo cover without media rows", async () => {
  const data = fixture();
  data.media.splice(0, 1);
  assert.equal((await purgeDemoContent(data.client, "editor-fixture")).ok, true);
  assert.deepEqual([...data.objects], ["demo/unrelated.png"]);
});

test("cleanup refuses to detach a cover from an ordinary article", async () => {
  const data = fixture();
  data.articles.find((article) => article.id === "ordinary")!.cover_media_id = "demo-media";
  assert.equal((await purgeDemoContent(data.client, "editor-fixture")).ok, false);
  assert.equal(data.articles.length, 7);
  assert.ok(data.objects.has(knownCover));
});

test("a Storage response that skips a listed cover keeps its media row for retry", async () => {
  const data = fixture();
  data.failures.add("storage-remove-skipped");
  assert.equal((await purgeDemoContent(data.client, "editor-fixture")).ok, false);
  assert.ok(data.media.some((row) => row.id === "demo-media"));
  assert.ok(data.objects.has(knownCover));
});
