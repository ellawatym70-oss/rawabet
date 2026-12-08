import assert from "node:assert/strict";
import { createFixtureActionInvoker, isFixtureEditor } from "./verify-publication-lifecycle.mjs";

const query = "معاينة محلية";

export function createPreviewReleaseFixture(articleTemplate, collectionTemplate) {
  let media = {
    id: "release-preview-media", is_demo: true, alt_text: "صورة اختبار معزولة",
    storage_path: "demo/demo-sourced-australia-age-restrictions.png",
  };
  let storedPath = media.storage_path;
  let article = {
    ...articleTemplate, id: "release-preview-article", slug: "demo-sourced-australia-age-restrictions",
    title: "معاينة محلية لاختبار التنظيف", is_demo: true, cover_media_id: media.id,
  };
  let collection = {
    ...collectionTemplate, id: "release-preview-collection", slug: "demo-sourced-school-platforms-screen-habits",
    title: "ملف معاينة معزول", is_demo: true, cover_media_id: media.id,
  };
  const slots = [
    { slot_key: "hero", article_id: article.id, collection_id: null },
    { slot_key: "featured_collection", article_id: null, collection_id: collection.id },
  ];
  const purged = [];

  function send(response, data) {
    response.setHeader("content-type", "application/json");
    response.end(JSON.stringify(data));
    return true;
  }

  return {
    article: () => article,
    collection: () => collection,
    media: () => media,
    searchResults: (text) => text === query ? [article].filter(Boolean) : null,
    state: () => ({ article, collection, media, storedPath, slots, purged }),
    async handle(request, response, url) {
      const table = url.pathname.split("/").at(-1);
      const filters = url.searchParams;
      if (table === "frontpage_slots" && request.method === "GET" && (article || collection)) {
        return send(response, slots);
      }
      if (!isFixtureEditor(request)) return false;
      if (filters.get("is_demo") === "eq.true" && ["articles", "collections", "media"].includes(table)) {
        const row = { articles: article, collections: collection, media }[table];
        if (request.method === "GET") return send(response, [row].filter(Boolean));
        if (request.method === "HEAD") {
          response.setHeader("content-range", row ? "0-0/1" : "*/0");
          response.end();
          return true;
        }
        assert.equal(request.method, "DELETE");
        assert.ok(row, table);
        assert.equal(filters.get("id"), `in.(${row.id})`);
        if (table === "articles") article = null;
        if (table === "collections") collection = null;
        if (table === "media") media = null;
        purged.push(table);
        return send(response, null);
      }
      if (table === "article_trash_has_media") return send(response, false);
      if (filters.get("is_demo") === "eq.false" && ["articles", "collections", "media"].includes(table)) {
        assert.equal(request.method, "GET");
        assert.ok(filters.has("cover_media_id") || filters.has("storage_path"));
        return send(response, []);
      }
      if (url.pathname === "/storage/v1/object/list/media") {
        assert.equal(request.method, "POST");
        return send(response, storedPath ? [{ id: "stored-cover", name: storedPath.split("/").at(-1) }] : []);
      }
      if (url.pathname === "/storage/v1/object/media" && request.method === "DELETE") {
        let body = "";
        for await (const chunk of request) body += chunk;
        assert.deepEqual(JSON.parse(body).prefixes, [storedPath]);
        const removed = storedPath;
        storedPath = null;
        purged.push("storage");
        return send(response, [{ name: removed }]);
      }
      if (table === "frontpage_slots" && request.method === "PATCH") {
        const key = filters.has("collection_id") ? "collection_id" : "article_id";
        const slot = slots.find((entry) => entry[key] && filters.get(key) === `in.(${entry[key]})`);
        assert.ok(slot, `Preview slot filtered by ${key}`);
        slot[key] = null;
        return send(response, null);
      }
      return false;
    },
  };
}

export async function verifyPreviewRelease(origin, fixture, regularArticle, regularCollection) {
  const article = fixture.article();
  const collection = fixture.collection();
  const articlePath = "/articles/" + article.slug;
  const collectionPath = "/collections/" + collection.slug;
  const paths = [
    ["/api/public/views/frontpage", [article.slug, collection.slug]],
    ["/api/public/views/feed", [article.slug]],
    ["/api/public/views/spotlight", [collection.slug]],
    ["/api/public/views/section?slug=news", [article.slug]],
    ["/api/public/views/collections", [collection.slug]],
    ["/api/public/search?q=" + encodeURIComponent(query), [article.slug]],
    ["/rss.xml", [articlePath]],
    ["/sitemap.xml", [articlePath, collectionPath]],
  ];
  async function verifyFeeds(visible) {
    for (const [path, previewMarkers] of paths) {
      const response = await fetch(origin + path);
      assert.equal(response.status, 200, path);
      const body = await response.text();
      for (const marker of previewMarkers) assert.equal(body.includes(marker), visible, `${path}: ${marker}`);
    }
  }
  const articleJson = "/api/public" + articlePath;
  const collectionJson = "/api/public/views/collection?slug=" + collection.slug;

  async function verifyDetail(path, expectedStatus) {
    const response = await fetch(origin + path, { redirect: "manual" });
    assert.equal(response.status, expectedStatus, path);
    await response.body?.cancel();
  }

  await verifyFeeds(true);
  for (const path of [articlePath, articleJson, collectionJson]) await verifyDetail(path, 200);
  const invoke = createFixtureActionInvoker(origin, "/studio/settings");
  await invoke("seedDemoEditorialContentAction", [], /"ok":false/);
  await invoke("purgeDemoEditorialContentAction", []);
  assert.deepEqual(fixture.state(), {
    article: null, collection: null, media: null, storedPath: null,
    slots: [
      { slot_key: "hero", article_id: null, collection_id: null },
      { slot_key: "featured_collection", article_id: null, collection_id: null },
    ],
    purged: ["collections", "articles", "storage", "media"],
  });

  await verifyFeeds(false);
  for (const path of [articlePath, articleJson, collectionJson]) await verifyDetail(path, 404);
  await verifyDetail("/api/public/articles/" + regularArticle.slug, 200);
  await verifyDetail("/api/public/views/collection?slug=" + regularCollection.slug, 200);
  await invoke("purgeDemoEditorialContentAction", []);
  assert.deepEqual(fixture.state().purged, ["collections", "articles", "storage", "media"]);
  console.log("Verified release-mode seeding is blocked and preview cleanup removes warmed public data while preserving ordinary content.");
}
