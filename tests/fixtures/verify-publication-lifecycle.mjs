import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const editorId = "34bd5a80-86e8-4a63-93d2-866e5a1657ae";
const articleId = "11b86495-f34a-4d5a-b70f-2ccb756f4aa6";
const token = "local-publication-fixture-token";
const editor = {
  id: editorId, full_name: "محرر الاختبار المحلي", slug: "lifecycle-editor",
  email: null, role: "editor_in_chief", can_review_facts: false,
  bio: "", avatar_media_id: null, is_active: true,
};
const searchPhrase = "دورة النشر المحلية";
const firstSlug = "اختبار-دورة-النشر";
const nextSlug = "اختبار-رابط-النشر-الجديد";
const bodyText = "فقرة معزولة لاختبار رحلة النشر وتحديث الرابط ثم سحب المادة من الموقع.";
const draft = {
  id: articleId, title: "مادة لاختبار دورة النشر", slug: firstSlug, type: "article",
  content_json: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: bodyText }] }] },
  content_text: bodyText, excerpt: "ملخص كاف للتحقق من دورة النشر في البناء المحلي.",
  created_by: editorId, kicker: "", subtitle: "", version: 1, status: "draft",
  cover_media_id: null, reading_time_min: 1, facts_reviewed: false, scheduled_at: null,
  published_at: "2026-12-03T11:00:00Z", updated_at: "2026-12-03T12:00:00Z", type_data: {}, seo_meta: {},
};

function json(response, data, status = 200) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(data));
}

async function readJson(request) {
  let text = "";
  for await (const chunk of request) text += chunk;
  return JSON.parse(text);
}

export function createPublicationFixture() {
  let article = { ...draft };
  let hero = false;
  let trashed = false;
  const redirects = new Set();
  const transitions = [];
  return {
    publishedArticle: () => article.status === "published" ? article : null,
    historicalTarget: (slug) => redirects.has(slug) ? article : null,
    searchResults: (query) => query === searchPhrase ? (article.status === "published" ? [article] : []) : null,
    state: () => ({ version: article.version, slug: article.slug, status: article.status, title: article.title, hero, trashed, transitions }),
    async handle(request, response, url) {
      const table = url.pathname.split("/").at(-1);
      const filters = url.searchParams;
      const authorized = request.headers.authorization === `Bearer ${token}`;
      if (url.pathname === "/auth/v1/user" && authorized) {
        json(response, { id: editorId, aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" });
      } else if (authorized && table === "profiles" && filters.get("id") === `eq.${editorId}`) {
        json(response, [editor]);
      } else if (authorized && table === "articles" && filters.get("id") === `eq.${articleId}`) {
        if (request.method === "PATCH") {
          const patch = await readJson(request);
          if (filters.get("version") !== `eq.${article.version}`) {
            json(response, []);
            return true;
          }
          article = { ...article, ...patch };
        }
        json(response, trashed ? [] : [article]);
      } else if (table === "frontpage_slots" && (request.method === "GET" || authorized)) {
        if (request.method === "POST") {
          const [slot] = await readJson(request);
          hero = slot.slot_key === "hero" && slot.article_id === articleId;
        }
        json(response, hero ? [{ slot_key: "hero", article_id: articleId, collection_id: null }] : []);
      } else if (authorized && table === "article_slug_redirects" && request.method === "POST") {
        const alias = await readJson(request);
        assert.equal(alias.article_id, articleId);
        redirects.add(alias.old_slug);
        json(response, null);
      } else if (authorized && table === "activity_log" && request.method === "POST") {
        const activity = await readJson(request);
        if (activity.entity_id === articleId) transitions.push(activity.to_status);
        json(response, null);
      } else if (authorized && table === "article_revisions" && request.method === "POST") {
        json(response, []);
      } else if (authorized && table === "move_articles_to_trash" && request.method === "POST") {
        assert.deepEqual(await readJson(request), { article_ids: [articleId] });
        trashed = true;
        hero = false;
        article = { ...article, status: "archived", version: article.version + 1 };
        json(response, [{ article_slug: article.slug }]);
      } else if (authorized && table === "restore_trashed_article" && request.method === "POST") {
        assert.deepEqual(await readJson(request), { article_id: articleId });
        assert.equal(trashed, true);
        trashed = false;
        article = { ...article, status: "draft", published_at: null, version: article.version + 1 };
        json(response, true);
      } else {
        return false;
      }
      return true;
    },
  };
}

export async function verifyPublicationLifecycle(origin, fixture) {
  // Resolve server-action IDs from this production build. No hardcoded build IDs or live credentials.
  const manifest = JSON.parse(readFileSync(new URL("../../.next/server/server-reference-manifest.json", import.meta.url), "utf8"));
  const editorPath = `/studio/articles/${articleId}`;
  const session = {
    access_token: token, refresh_token: "local-fixture-refresh", token_type: "bearer",
    expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: editorId, aud: "authenticated" },
  };
  const cookie = `sb-127-auth-token=base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;

  async function invoke(exportedName, payload, expected = /"ok":true/) {
    const entry = Object.entries(manifest.node).find(([, action]) => action.exportedName === exportedName);
    assert.ok(entry, `Server action ${exportedName} present in production`);
    const response = await fetch(origin + editorPath, {
      method: "POST", redirect: "manual", body: JSON.stringify([payload]),
      headers: { origin, cookie, "next-action": entry[0], "content-type": "text/plain;charset=UTF-8" },
    });
    assert.equal(response.status, 200, exportedName);
    assert.match(await response.text(), expected, exportedName);
  }

  const articlePath = (slug) => `/articles/${encodeURIComponent(slug)}`;
  async function verifyPublicRoutes(expectedSlug) {
    const paths = [
      "/api/public/views/frontpage", "/api/public/views/section?slug=articles",
      `/api/public/search?q=${encodeURIComponent(searchPhrase)}`, "/rss.xml", "/sitemap.xml",
    ];
    for (const path of paths) {
      const response = await fetch(origin + path);
      assert.equal(response.status, 200, path);
      const content = await response.text();
      for (const candidate of [firstSlug, nextSlug]) {
        const locator = path.startsWith("/api/") ? `"slug":"${candidate}"` : origin + articlePath(candidate);
        assert.equal(content.includes(locator), expectedSlug === candidate, `${path} visibility for ${candidate}`);
      }
    }
  }

  async function verifyArticle(slug, status, redirectSlug) {
    const response = await fetch(origin + articlePath(slug), { redirect: "manual" });
    assert.equal(response.status, status, slug);
    if (redirectSlug) assert.equal(new URL(response.headers.get("location"), origin).pathname, articlePath(redirectSlug));
    await response.body?.cancel();
    if (status === 308) return;
    const data = await fetch(origin + "/api/public" + articlePath(slug));
    assert.equal(data.status, status, slug);
    if (status === 200) {
      const { article } = await data.json();
      assert.equal(article.slug, slug);
      assert.equal(article.title, fixture.state().title);
    }
    else await data.body?.cancel();
  }

  await verifyPublicRoutes(null);
  await verifyArticle(firstSlug, 404);
  await invoke("transitionArticleStatusAction", { articleId, expectedVersion: 1, nextStatus: "published" });
  assert.equal(fixture.state().status, "published");
  await verifyPublicRoutes(firstSlug);
  await verifyArticle(firstSlug, 200);

  await invoke("updateFrontpageSlotsAction", { slots: [{ slot_key: "hero", article_id: articleId, collection_id: null }] });
  assert.equal(fixture.state().hero, true);
  const frontpage = await fetch(origin + "/api/public/views/frontpage");
  assert.equal((await frontpage.json()).data.railArticles[0].id, articleId);

  const renamedTitle = "عنوان محدث لاختبار استمرارية النشر";
  await invoke("saveArticleDraftAction", { ...draft, expectedVersion: 2, slug: nextSlug, title: renamedTitle });
  assert.equal(fixture.state().slug, nextSlug);
  assert.equal(fixture.state().title, renamedTitle);
  await verifyArticle(firstSlug, 308, nextSlug);
  await verifyArticle(nextSlug, 200);
  await verifyPublicRoutes(nextSlug);

  await invoke("transitionArticleStatusAction", { articleId, expectedVersion: 2, nextStatus: "draft" }, /"code":"CONFLICT"/);
  await verifyPublicRoutes(nextSlug);
  await invoke("transitionArticleStatusAction", { articleId, expectedVersion: 3, nextStatus: "draft" });
  assert.equal(fixture.state().status, "draft");
  await verifyArticle(firstSlug, 404);
  await verifyArticle(nextSlug, 404);
  await verifyPublicRoutes(null);
  assert.deepEqual(fixture.state().transitions, ["published", "draft"]);

  await invoke("transitionArticleStatusAction", { articleId, expectedVersion: 4, nextStatus: "published" });
  await verifyPublicRoutes(nextSlug);
  await invoke("deleteArticleAction", articleId);
  assert.equal(fixture.state().trashed, true);
  await verifyPublicRoutes(null);
  await verifyArticle(firstSlug, 404);
  await verifyArticle(nextSlug, 404);

  await invoke("restoreTrashedArticleAction", articleId);
  assert.equal(fixture.state().trashed, false);
  const restoredResponse = await fetch(`${origin}/api/studio/views/article-edit?id=${articleId}`, { headers: { cookie } });
  assert.equal(restoredResponse.status, 200);
  const { initialArticle: restored } = await restoredResponse.json();
  assert.equal(restored.status, "draft");
  assert.equal(restored.title, renamedTitle);
  assert.equal(restored.version, 7);
  assert.deepEqual(restored.content_json, draft.content_json);
  await verifyPublicRoutes(null);
  await verifyArticle(nextSlug, 404);
  const unaffected = await fetch(origin + "/api/public/articles/fixture-article-1");
  assert.equal(unaffected.status, 200);
  await unaffected.body?.cancel();
  console.log("Verified authenticated publication, curation, rename, stale-version rejection, unpublish, trash and draft restoration across warmed public routes.");
}
