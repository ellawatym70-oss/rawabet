import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import { verifyPublicIndexing } from "./verify-public-indexing.mjs";
import { createPublicationFixture, verifyPublicationLifecycle } from "./verify-publication-lifecycle.mjs";
import { createPreviewReleaseFixture, verifyPreviewRelease } from "./verify-preview-release.mjs";
import { verifyStudioPermissions } from "./verify-studio-permissions.mjs";

const host = "127.0.0.1";
const collection = {
  id: "fixture-collection", slug: "fixture-collection", title: "ملف اختبار معزول",
  intro: "بيانات لاختبار الترقيم في نسخة الإنتاج.", cover_media_id: null,
  published_at: "2026-12-03T12:00:00Z", status: "published",
};
const articles = Array.from({ length: 14 }, (_, index) => ({
  id: `fixture-${index + 1}`, slug: `fixture-article-${index + 1}`,
  type: "article", title: `مادة اختبار ${index + 1}`, kicker: "", subtitle: "",
  excerpt: "ملخص للتحقق من مسارات عرض المادة.", cover_media_id: null,
  published_at: "2026-12-03T12:00:00Z", updated_at: "2026-12-03T12:00:00Z",
  reading_time_min: 1, facts_reviewed: false, type_data: {}, seo_meta: {}, created_by: null,
  content_json: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "متن اختبار معزول." }] }] },
  status: index === 13 ? "draft" : "published",
}));
// The fixture models the anonymous API, while the hosted project's RLS gets its own owner-run check.
const published = articles.filter(({ status }) => status === "published");
const reportCover = {
  id: "fixture-report-cover", storage_path: "demo/demo-sourced-hbsc-social-media-data.png",
  alt_text: "أشخاص يمسكون هواتفهم", caption: "صورة توضيحية", credit: "fauxels / Pexels",
  focal_x: 0.5, focal_y: 0.5, width: 1200, height: 750,
};
const sampleVideo = { type: "youtubeBlock", attrs: { videoId: "M7lc1UVf-VE", title: "فيديو فحص المشغّل" } };
const chart = {
  type: "dataChartBlock",
  attrs: {
    title: "جدول فحص الرسم", chartType: "bar", unit: "%", sourceName: "عينة بيانات محلية",
    rows: [{ label: "٢٠٢٥", value: 10 }, { label: "٢٠٢٦", value: 12 }],
  },
};
const sampleTypes = [
  { type: "news", title: "خبر لفحص قالب القراءة", type_data: { location: "القاهرة", source_name: "مصدر لفحص القالب" } },
  { type: "investigation", title: "تحقيق لفحص قالب القراءة", type_data: { question: "سؤال لفحص القالب", methodology: "منهجية لفحص قالب التحقيق" } },
  { type: "interview", title: "حوار لفحص قالب القراءة", type_data: { guest_name: "ضيف لفحص القالب", guest_role: "ضيف العينة" } },
  { type: "story", title: "قصة لفحص قالب القراءة", type_data: { privacy_names_changed: true } },
  { type: "data_report", title: "تقرير لفحص قالب القراءة", type_data: { data_source: "بيانات معزولة للاختبار", methodology_note: "ملاحظة لفحص قالب التقرير" } },
];
const readerArticles = sampleTypes.map((sample) => ({
  ...published[0], ...sample,
  id: `fixture-${sample.type}`, slug: `fixture-${sample.type}`,
  ...(sample.type === "data_report" ? {
    cover_media_id: reportCover.id,
    content_json: { type: "doc", content: [...published[0].content_json.content, chart, sampleVideo] },
  } : {}),
}));
const historicalSlugs = new Map([
  ["عنوان-قديم", published[0]],
  ["مسودة-قديمة", articles.at(-1)],
]);
const searchTopic = { id: "fixture-topic", name: "عادات الشاشة", slug: "screen-habits", sort_order: 1 };
let includeDynamicContent = true;
let healthCheckAvailable = true;
const publication = createPublicationFixture();
const preview = createPreviewReleaseFixture(readerArticles[0], collection);

const fixture = createServer(async (request, response) => {
  const url = new URL(request.url, "http://fixture.test");
  const filters = url.searchParams;
  const table = url.pathname.split("/").at(-1);
  if (await preview.handle(request, response, url)) return;
  if (await publication.handle(request, response, url)) return;
  if (table === "axes" && !healthCheckAvailable) {
    response.writeHead(503, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ message: "Local health fixture temporarily unavailable" }));
    return;
  }
  if (table === "consume_request_budget") {
    let input = "";
    for await (const chunk of request) input += chunk;
    const { request_scope } = JSON.parse(input);
    response.setHeader("content-type", "application/json");
    response.end(request_scope === "login" ? "0" : "17");
    return;
  }
  if (table === "search_published_articles") {
    let body = "";
    for await (const chunk of request) body += chunk;
    const { search_query, filter_type, filter_axis_slug, filter_angle_slug, page_limit, page_offset } = JSON.parse(body);
    // Supply known ranked results for this request. SQL normalization and ranking are verified separately.
    const staticMatches = search_query === "الشَّاشات" && filter_type === "article" &&
      filter_axis_slug === null && filter_angle_slug === searchTopic.slug ? published : [];
    const matches = preview.searchResults(search_query) ?? publication.searchResults(search_query) ?? staticMatches;
    const page = matches.slice(page_offset, page_offset + page_limit).map((article) => {
      const row = { ...article, total_count: matches.length };
      delete row.content_json;
      return row;
    });
    response.setHeader("content-type", "application/json");
    response.end(JSON.stringify(page));
    return;
  }
  let rows = [];
  if (table === "articles") {
    const source = [...published, ...(includeDynamicContent ? readerArticles : [])];
    const lifecycleArticle = publication.publishedArticle();
    if (lifecycleArticle) source.splice(1, 0, lifecycleArticle);
    if (preview.article()) source.unshift(preview.article());
    const ids = filters.get("id")?.match(/^in\.\((.*)\)$/)?.[1].split(",");
    rows = source.filter((article) =>
      (!filters.has("slug") || filters.get("slug") === `eq.${article.slug}`) &&
      (!filters.has("type") || filters.get("type") === `eq.${article.type}`) &&
      (!ids || ids.includes(article.id)) &&
      filters.get("id") !== `neq.${article.id}`);
  } else if (table === "article_slug_redirects") {
    const oldSlug = filters.get("old_slug")?.replace(/^eq\./, "");
    const target = historicalSlugs.get(oldSlug) ?? publication.historicalTarget(oldSlug);
    if (target?.status === "published") rows = [{ old_slug: oldSlug, articles: { slug: target.slug, status: target.status } }];
  } else if (table === "angles") {
    rows = [searchTopic];
  } else if (table === "media") {
    const id = filters.get("id");
    const ids = id?.match(/^in\.\((.*)\)$/)?.[1].split(",");
    rows = [reportCover, preview.media()].filter((asset) =>
      asset && (id === `eq.${asset.id}` || ids?.includes(asset.id)));
  } else if (table === "sources" && filters.get("article_id") === "eq.fixture-investigation") {
    rows = [{ id: "fixture-source", kind: "document", title: "مرجع لفحص صندوق المصادر", publisher: "", url: null, published_date: null, note: "", sort_order: 0 }];
  } else if (table === "collections") {
    const ids = filters.get("id")?.match(/^in\.\((.*)\)$/)?.[1].split(",");
    rows = (includeDynamicContent ? [collection, preview.collection()] : []).filter((entry) =>
      entry && (!filters.has("slug") || filters.get("slug") === `eq.${entry.slug}`) &&
      (!ids || ids.includes(entry.id)));
  } else if (table === "collection_items") {
    rows = published.map((article, sort_order) => ({
      collection_id: collection.id, article_id: article.id, sort_order,
      articles: Object.fromEntries(Object.entries(article).filter(([key]) => key !== "content_json")),
      collections: collection,
    }));
    const previewArticle = preview.article();
    const previewCollection = preview.collection();
    if (previewArticle && previewCollection) {
      const summary = { ...previewArticle };
      delete summary.content_json;
      rows.push({
        collection_id: previewCollection.id, article_id: previewArticle.id, sort_order: 0,
        articles: summary, collections: previewCollection,
      });
    }
    if (filters.has("article_id")) {
      rows = rows.filter((row) => filters.get("article_id") === `eq.${row.article_id}`);
    }
    if (filters.get("collection_id")?.startsWith("eq.")) {
      rows = rows.filter((row) => filters.get("collection_id") === `eq.${row.collection_id}`);
    }
  }
  const total = rows.length;
  const offset = Number(filters.get("offset") ?? 0);
  rows = rows.slice(offset, offset + Number(filters.get("limit") ?? total));
  response.setHeader("content-type", "application/json");
  response.setHeader("content-range", rows.length ? `${offset}-${offset + rows.length - 1}/${total}` : `*/${total}`);
  response.end(JSON.stringify(rows));
});

async function listen(server) {
  server.listen(0, host);
  await once(server, "listening");
  return server.address().port;
}

function npm(script, env) {
  assert.ok(process.env.npm_execpath, "Run through npm run test:release:local");
  return spawn(process.execPath, [process.env.npm_execpath, "run", script], { env, stdio: "inherit" });
}

const portReservation = createServer();
const appPort = await listen(portReservation);
portReservation.close();
const fixturePort = await listen(fixture);
const origin = `http://${host}:${appPort}`;
const env = {
  ...process.env,
  NEXT_PUBLIC_SITE_URL: origin,
  NEXT_PUBLIC_SUPABASE_URL: `http://${host}:${fixturePort}`,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local-fixture",
  SUPABASE_SECRET_KEY: "local-fixture",
  RAWABET_ENABLE_DEMO_CONTENT: "0",
  RAWABET_PREVIEW_LOCAL_COVERS: "1",
  RAWABET_RATE_LIMIT_IP_HEADER: " ",
  RAWABET_TEST_ORIGIN: origin,
  RAWABET_PUBLISHED_ARTICLE_SLUG: published[0].slug,
  RAWABET_PUBLISHED_COLLECTION_SLUG: collection.slug,
};

let app;
async function startApp(env) {
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", host, "--port", String(appPort)], {
    env, stdio: "inherit",
  });
  app = server;
  let ready = false;
  for (let attempt = 0; attempt < 50 && !ready; attempt++) {
    const response = await fetch(origin + "/robots.txt").catch(() => null);
    ready = response?.ok === true;
    await response?.body?.cancel();
    if (!ready) await delay(200);
  }
  assert.ok(ready, "Production server is listening");
}

const fixedNavigation = ["/", "/sections/news", "/sections/investigations", "/sections/articles"];

async function verifyHealthRecovery() {
  for (const [available, statusCode, status, database] of [
    [true, 200, "ok", "connected"],
    [false, 503, "degraded", "error"],
    [true, 200, "ok", "connected"],
  ]) {
    healthCheckAvailable = available;
    const response = await fetch(origin + "/api/health");
    assert.equal(response.status, statusCode);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const body = await response.json();
    assert.deepEqual(Object.keys(body).sort(), ["app", "database", "status", "timestamp"]);
    assert.equal(body.status, status);
    assert.equal(body.app, "rawabet");
    assert.equal(body.database, database);
    assert.ok(Number.isFinite(Date.parse(body.timestamp)));
  }
  console.log("Verified production health responds 200 → 503 → 200 during a local database failure and recovery.");
}

async function verifyNavigation(dynamicLinks, overflowLinks) {
  const response = await fetch(origin + "/api/public/views/chrome");
  assert.equal(response.status, 200);
  const { nav } = await response.json();
  assert.deepEqual(nav.primaryItems.map(({ href }) => href), [...fixedNavigation, ...dynamicLinks]);
  assert.deepEqual(nav.overflowItems.map(({ href }) => href), overflowLinks);
}

async function verifySearch() {
  const url = new URL("/api/public/search", origin);
  url.search = new URLSearchParams({ q: "  الشَّاشات  ", type: "article", angle: "screen-habits" });
  const pages = [];
  for (const page of [1, 2]) {
    url.searchParams.set("page", String(page));
    const response = await fetch(url);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const { results, topics } = await response.json();
    assert.ok(topics.some(({ slug }) => slug === "screen-habits"));
    assert.equal(results.page, page);
    assert.equal(results.totalPages, 2);
    assert.equal(results.totalCount, 13);
    assert.ok(results.items.every((item) => item.type === "article" && !("contentJson" in item) && !("content_json" in item)));
    pages.push(results.items.map(({ slug }) => slug));
  }
  assert.deepEqual(pages.map((page) => page.length), [12, 1]);
  assert.deepEqual(pages.flat(), published.map(({ slug }) => slug));
}

async function verifyHistoricalLinks() {
  const documentPath = (slug) => `/articles/${encodeURIComponent(slug)}`;
  const previous = await fetch(origin + documentPath("عنوان-قديم"), { redirect: "manual" });
  assert.equal(previous.status, 308);
  const location = previous.headers.get("location");
  assert.ok(location);
  assert.equal(new URL(location, origin).href, origin + documentPath(published[0].slug));
  await previous.body?.cancel();

  const unpublished = await fetch(origin + documentPath("مسودة-قديمة"), { redirect: "manual" });
  assert.equal(unpublished.status, 404);
  assert.equal(unpublished.headers.get("location"), null);
  await unpublished.body?.cancel();
}

try {
  assert.equal((await once(npm("build", env), "exit"))[0], 0, "Production build");
  await startApp(env);
  await verifyPreviewRelease(origin, preview, published[0], collection);
  assert.equal((await once(npm("test:integration", env), "exit"))[0], 0, "Public and studio HTTP tests");
  await verifyHealthRecovery();

  const pages = [];
  for (const page of [1, 2]) {
    const url = new URL("/api/public/views/collection", origin);
    url.search = new URLSearchParams({ slug: collection.slug, page: String(page) });
    const response = await fetch(url);
    assert.equal(response.status, 200);
    const { data } = await response.json();
    assert.equal(data.collection.itemCount, published.length);
    pages.push(data.articles.map(({ id }) => id));
  }
  assert.deepEqual(pages.map((ids) => ids.length), [12, 1]);
  assert.deepEqual(pages.flat(), published.map(({ id }) => id));

  const draftPath = `/articles/${articles.at(-1).slug}`;
  for (const prefix of ["", "/api/public"]) {
    const response = await fetch(origin + prefix + draftPath, { redirect: "manual" });
    assert.equal(response.status, 404, prefix + draftPath);
    await response.body?.cancel();
  }
  console.log("Verified collection splits into 12 + 1 published articles and the draft returns HTTP 404.");

  await verifySearch();
  await verifyHistoricalLinks();
  await verifyNavigation(["/sections/stories", "/sections/interviews"], ["/sections/data-reports", "/collections"]);
  console.log("Verified Arabic filtered search, historical article URLs, and populated navigation.");
  await verifyPublicIndexing(origin, [published[0], ...readerArticles], articles.at(-1).slug);
  await verifyPublicationLifecycle(origin, publication);
  await verifyStudioPermissions(origin, publication);
  if (process.env.RAWABET_TEST_BROWSER) {
    const { verifyEditorContinuity } = await import("./verify-editor-continuity.mjs");
    await verifyEditorContinuity(origin, publication, process.env.RAWABET_TEST_BROWSER, [published[0], ...readerArticles]);
  }

  const stopped = once(app, "exit");
  app.kill();
  await stopped;
  includeDynamicContent = false;
  await startApp({ ...env, RAWABET_RATE_LIMIT_IP_HEADER: "x-fixture-client" });
  await verifyNavigation([], []);
  console.log("Verified navigation keeps only fixed links without published dynamic content.");
  const searchUrl = origin + "/api/public/search?q=fixture";
  const missingClient = await fetch(searchUrl);
  assert.equal(missingClient.status, 503);
  await missingClient.body?.cancel();
  const limited = await fetch(searchUrl, { headers: { "x-fixture-client": "192.0.2.10" } });
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("retry-after"), "17");
  assert.equal(limited.headers.get("cache-control"), "no-store");
  await limited.body?.cancel();
  console.log("Verified search returns 429 with Retry-After when limited and 503 without a trusted client address.");
} finally {
  app?.kill();
  fixture.close();
}
