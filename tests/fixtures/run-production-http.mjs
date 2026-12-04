import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { setTimeout as delay } from "node:timers/promises";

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

const fixture = createServer((request, response) => {
  const url = new URL(request.url, "http://fixture.test");
  const filters = url.searchParams;
  const table = url.pathname.split("/").at(-1);
  if (table === "consume_request_budget") {
    response.setHeader("content-type", "application/json");
    response.end("17");
    return;
  }
  let rows = [];
  if (table === "articles") {
    rows = published.filter((article) =>
      (!filters.has("slug") || filters.get("slug") === `eq.${article.slug}`) &&
      (!filters.has("type") || filters.get("type") === `eq.${article.type}`) &&
      filters.get("id") !== `neq.${article.id}`);
  } else if (table === "collections") {
    rows = !filters.has("slug") || filters.get("slug") === `eq.${collection.slug}` ? [collection] : [];
  } else if (table === "collection_items") {
    rows = published.map((article, sort_order) => ({
      collection_id: collection.id, article_id: article.id, sort_order,
      articles: Object.fromEntries(Object.entries(article).filter(([key]) => key !== "content_json")),
      collections: collection,
    }));
    if (filters.has("article_id")) {
      rows = rows.filter((row) => filters.get("article_id") === `eq.${row.article_id}`);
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

try {
  assert.equal((await once(npm("build", env), "exit"))[0], 0, "Production build");
  await startApp(env);
  assert.equal((await once(npm("test:integration", env), "exit"))[0], 0, "Public and studio HTTP tests");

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

  const stopped = once(app, "exit");
  app.kill();
  await stopped;
  await startApp({ ...env, RAWABET_RATE_LIMIT_IP_HEADER: "x-fixture-client" });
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
