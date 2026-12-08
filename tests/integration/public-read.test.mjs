import assert from "node:assert/strict";
import { test } from "node:test";

const origin = process.env.RAWABET_TEST_ORIGIN;
assert.ok(origin, "Set RAWABET_TEST_ORIGIN to a running Rawabet server");

test("fixed navigation and a reading placeholder arrive in the document before browser data", async () => {
  const html = await (await fetch(new URL("/", origin))).text();
  const header = html.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0] ?? "";
  assert.ok(header.includes('href="/sections/news"'), "News link is immediately available");
  assert.ok(html.includes("data-loading-layout"), "The reading layout is already reserved");
});

test("search HTML serves a browser loading state and no result markup", async () => {
  const response = await fetch(new URL("/search?q=الشاشات", origin));
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /جاري تحميل البحث…/);
  assert.doesNotMatch(html, /id="search-query-input"/);
});

test("search API accepts an Arabic query and normalizes an invalid page", async () => {
  const response = await fetch(new URL("/api/public/search?q=الشاشات&page=0", origin));
  assert.equal(response.status, 200);
  const { results, topics, numeralStyle } = await response.json();
  assert.ok(Array.isArray(results.items));
  assert.equal(results.page, 1);
  assert.ok(Array.isArray(topics));
  assert.equal(typeof numeralStyle, "string");
  assert.ok(results.items.every((item) => !("contentJson" in item) && !("content_json" in item)));
});

test("public search rejects excessive query and topic lengths", async () => {
  for (const [field, sample] of [["q", "ب".repeat(161)], ["angle", "م".repeat(121)]]) {
    const url = new URL("/api/public/search", origin);
    url.searchParams.set(field, sample);
    const response = await fetch(url);
    assert.equal(response.status, 400, field);
    assert.match(response.headers.get("cache-control") ?? "", /no-store/);
    assert.equal(typeof (await response.json()).error, "string");
  }
});

test("public view API rejects unknown views", async () => {
  const response = await fetch(new URL("/api/public/views/unknown", origin));
  assert.equal(response.status, 404);
});

test("a published collection exposes a bounded page and total article count", async (context) => {
  const list = await fetch(new URL("/api/public/views/collections", origin));
  assert.equal(list.status, 200);
  const { collections } = await list.json();
  const slug = process.env.RAWABET_PUBLISHED_COLLECTION_SLUG ?? collections[0]?.slug;
  if (!slug) return context.skip("No published collection in the test environment");

  const pageUrl = new URL("/api/public/views/collection", origin);
  pageUrl.searchParams.set("slug", slug);
  pageUrl.searchParams.set("page", "invalid");
  const first = await fetch(pageUrl);
  assert.equal(first.status, 200);
  const { data } = await first.json();
  assert.deepEqual(data.pagination, {
    page: 1,
    offset: 0,
    totalPages: Math.max(1, Math.ceil(data.collection.itemCount / 12)),
  });
  assert.equal(data.articles.length, Math.min(12, data.collection.itemCount));
  assert.ok(data.articles.every((article) => !("contentJson" in article) && !("content_json" in article)));

  const direct = await fetch(new URL(`/collections/${encodeURIComponent(slug)}?page=2`, origin));
  assert.equal(direct.status, 200);
  pageUrl.searchParams.set("page", "2");
  const second = await fetch(pageUrl);
  assert.equal(second.status, 200);
  const { data: next } = await second.json();
  assert.equal(next.pagination.page, Math.min(2, data.pagination.totalPages));
  assert.equal(next.pagination.offset, (next.pagination.page - 1) * 12);
  if (next.pagination.page > 1) {
    assert.ok(next.articles.every(({ id }) => data.articles.every((article) => article.id !== id)));
  }
});

test("missing article returns 404 from the document and JSON endpoints", async () => {
  const slug = "rawabet-integration-article-does-not-exist";
  for (const prefix of ["/articles/", "/api/public/articles/"]) {
    const response = await fetch(new URL(prefix + slug, origin), { redirect: "manual" });
    assert.equal(response.status, 404, prefix);
  }
});

test("published article has index metadata and is loaded via its public JSON endpoint", async (context) => {
  const frontpage = await fetch(new URL("/api/public/views/frontpage", origin));
  assert.equal(frontpage.status, 200);
  const { data } = await frontpage.json();
  const slug = process.env.RAWABET_PUBLISHED_ARTICLE_SLUG ?? data.railArticles[0]?.slug;
  if (!slug) return context.skip("No published article in the test environment");

  const path = `/articles/${encodeURIComponent(slug)}`;
  const page = await fetch(new URL(path, origin), {
    headers: { "User-Agent": "facebookexternalhit/1.1" },
  });
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /property="og:title"/);
  assert.match(html, /application\/ld\+json/);
  assert.doesNotMatch(html, /<article\b/);

  const response = await fetch(new URL("/api/public" + path, origin));
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  assert.equal((await response.json()).article.slug, slug);
});

test("RSS and sitemap are available to clients without JavaScript", async () => {
  const [rss, sitemap] = await Promise.all(
    ["/rss.xml", "/sitemap.xml"].map((path) => fetch(new URL(path, origin))),
  );
  assert.equal(rss.status, 200);
  assert.equal(sitemap.status, 200);
  assert.match(rss.headers.get("cache-control") ?? "", /no-store/);
  assert.match(await rss.text(), /<rss\b/);
  assert.match(await sitemap.text(), /<urlset\b/);
});

test("crawler rules permit public data fetching and exclude the studio", async () => {
  const response = await fetch(new URL("/robots.txt", origin));
  assert.equal(response.status, 200);
  const body = await response.text();
  assert.match(body, /Allow: \/api\/public\//);
  assert.match(body, /Disallow: \/studio\//);
});

for (const [path, view, field] of [
  ["/", "frontpage", "data"],
  ["/authors", "authors", "authors"],
  ["/collections", "collections", "collections"],
  ["/archive", "archive", "articlesPage"],
]) {
  test(`${path} has a browser loading state and a separate data response`, async () => {
    const page = await fetch(new URL(path, origin));
    assert.equal(page.status, 200);
    assert.match(await page.text(), /جاري تحميل/);
    const response = await fetch(new URL(`/api/public/views/${view}`, origin));
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control") ?? "", /no-store/);
    assert.ok(field in await response.json());
  });
}
