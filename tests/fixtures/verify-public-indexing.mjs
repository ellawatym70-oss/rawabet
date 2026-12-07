import assert from "node:assert/strict";

const sections = {
  article: "articles",
  news: "news",
  investigation: "investigations",
  interview: "interviews",
  story: "stories",
  data_report: "data-reports",
};

async function read(origin, pathname, headers) {
  const response = await fetch(new URL(pathname, origin), { headers, redirect: "manual" });
  assert.equal(response.status, 200, pathname);
  return response;
}

export async function verifyPublicIndexing(origin, samples, draftSlug) {
  const [rss, sitemap] = await Promise.all(["/rss.xml", "/sitemap.xml"].map(async (path) =>
    (await read(origin, path)).text()));

  for (const { slug, type, title, published_at } of samples) {
    const pathname = `/articles/${encodeURIComponent(slug)}`;
    const canonical = origin + pathname;
    const html = await (await read(origin, pathname, { "User-Agent": "facebookexternalhit/1.1" })).text();
    assert.ok(html.includes(`<link rel="canonical" href="${canonical}"`), `Canonical URL for ${type}`);
    assert.ok(html.includes(`<meta property="og:title" content="${title}"`), `Open Graph title for ${type}`);
    assert.ok(html.includes(`<meta property="og:url" content="${canonical}"`), `Open Graph URL for ${type}`);
    const twitterCard = type === "data_report" ? "summary_large_image" : "summary";
    assert.ok(html.includes(`<meta name="twitter:card" content="${twitterCard}"`), `Twitter Card for ${type}`);
    if (type === "data_report") {
      assert.ok(html.includes(`<meta property="og:image" content="${origin}/demo/cover-data.png"`));
      const coverHint = (html.match(/<link\b[^>]*>/gi) ?? []).find((link) =>
        /rel="preload"/.test(link) && /as="image"/.test(link) && /cover-data\.png/.test(link));
      assert.ok(coverHint, "The published report document preloads its responsive cover");
      assert.match(coverHint, /imagesrcset=/i);
      assert.match(coverHint, /imagesizes=/i);
    }

    const scripts = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
    const structured = scripts.map(([, json]) => JSON.parse(json)).find(({ url }) => url === canonical);
    assert.ok(structured, `Article structured data for ${type}`);
    assert.equal(structured["@type"], type === "article" ? "Article" : "NewsArticle");
    assert.equal(structured.headline, title);
    assert.equal(structured.datePublished, published_at);
    assert.equal(structured.inLanguage, "ar");
    assert.ok(rss.includes(`<link>${canonical}</link>`), `RSS entry for ${slug}`);
    assert.ok(sitemap.includes(`<loc>${canonical}</loc>`), `Sitemap entry for ${slug}`);
    assert.ok(sitemap.includes(`<loc>${origin}/sections/${sections[type]}</loc>`));

    const articleResponse = await read(origin, `/api/public${pathname}`);
    assert.equal(articleResponse.headers.get("cache-control"), "no-store");
    const { article } = await articleResponse.json();
    assert.equal(article.type, type);
    assert.equal(article.title, title);
    assert.equal(article.contentJson.type, "doc");

    const section = await read(origin, `/api/public/views/section?slug=${sections[type]}`);
    const { articlesPage } = await section.json();
    assert.ok(articlesPage.items.some((item) => item.slug === slug), `Article listed in ${sections[type]}`);
    assert.ok(articlesPage.items.every((item) => item.type === type && !("contentJson" in item) && !("content_json" in item)));
  }

  const archive = await read(origin, "/api/public/views/section?slug=articles&page=2");
  const { articlesPage } = await archive.json();
  assert.equal(articlesPage.totalPages, 2);
  assert.deepEqual(articlesPage.items.map(({ slug }) => slug), ["fixture-article-13"]);

  const draftUrl = `${origin}/articles/${encodeURIComponent(draftSlug)}`;
  assert.ok(!rss.includes(`<link>${draftUrl}</link>`), "Draft excluded from RSS");
  assert.ok(!sitemap.includes(`<loc>${draftUrl}</loc>`), "Draft excluded from sitemap");
  console.log("Verified the six article formats, section pagination, canonical URLs, sharing metadata, structured data, RSS, and sitemap.");
}
