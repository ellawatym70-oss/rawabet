import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scryptSync } from "node:crypto";

export const fixtureReviewPin = "12345678";
const fixturePinSalt = Buffer.alloc(16);
const fixturePinDigest = `${fixturePinSalt.toString("hex")}:${scryptSync(fixtureReviewPin, fixturePinSalt, 32).toString("hex")}`;

const editorId = "34bd5a80-86e8-4a63-93d2-866e5a1657ae";
const articleId = "11b86495-f34a-4d5a-b70f-2ccb756f4aa6";
const token = "local-publication-fixture-token";
const editor = {
  id: editorId, full_name: "محرر الاختبار المحلي", slug: "lifecycle-editor",
  email: null, role: "editor_in_chief", can_review_facts: false,
  bio: "", avatar_media_id: null, is_active: true,
};
const studioRoleCases = [
  ["owner", "writer", true, false],
  ["otherWriter", "writer", true, false],
  ["reviewer", "writer", true, true],
  ["editor", "editor", true, false],
  ["admin", "admin", true, false],
  ["mediaManager", "media_manager", true, false],
  ["inactive", "admin", false, true],
];
export const fixtureStudioActors = Object.fromEntries(studioRoleCases.map(([name, role, is_active, can_review_facts], index) => [
  name,
  {
    ...editor, id: `87a26e04-8fd4-4a26-ad9a-${String(index + 1).padStart(12, "0")}`,
    role, is_active, can_review_facts, slug: `fixture-${name}`, email: `${name}@example.test`,
  },
]));
fixtureStudioActors.chief = editor;

function fixtureAccessToken(actor) {
  return actor.id === editorId ? token : `local-studio-fixture-${actor.id}`;
}

const fixtureActorsByToken = new Map(Object.values(fixtureStudioActors).map((actor) => [
  `Bearer ${fixtureAccessToken(actor)}`, actor,
]));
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

export function isFixtureEditor(request) {
  return fixtureActorsByToken.has(request.headers.authorization);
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
  let reviewComment;
  const redirects = new Set();
  const transitions = [];
  return {
    publishedArticle: () => article.status === "published" ? article : null,
    historicalTarget: (slug) => redirects.has(slug) ? article : null,
    searchResults: (query) => query === searchPhrase ? (article.status === "published" ? [article] : []) : null,
    state: () => ({ version: article.version, slug: article.slug, status: article.status, title: article.title, hero, trashed, transitions }),
    reviewComment: () => reviewComment,
    useDraftOwner(owner) {
      assert.equal(article.status, "draft");
      article = { ...article, created_by: owner.id };
    },
    async handle(request, response, url) {
      const table = url.pathname.split("/").at(-1);
      const filters = url.searchParams;
      const actor = fixtureActorsByToken.get(request.headers.authorization);
      if (table === "read_review_pin_digest" && request.headers.apikey === "local-fixture") {
        const { actor_id } = await readJson(request);
        json(response, actor_id === editorId ? fixturePinDigest : null);
      } else if (table === "list_editorial_requests" && request.headers.apikey === "local-fixture") {
        const input = await readJson(request);
        assert.equal(input.admin_id, fixtureStudioActors.admin.id);
        json(response, [{ profile_id: fixtureStudioActors.inactive.id, email: "applicant@example.test",
          full_name: "عضو اختبار الدعوات", requested_at: "2026-12-05T00:00:00Z" }]);
      } else if (table === "return_article_from_review" && request.headers.apikey === "local-fixture") {
        const decision = await readJson(request);
        assert.equal(decision.actor_id, editorId);
        assert.equal(decision.target_article_id, articleId);
        if (decision.expected_version !== article.version || article.status !== "in_review") {
          json(response, false);
        } else {
          reviewComment = decision.review_comment;
          article = { ...article, status: "changes_requested", version: article.version + 1 };
          json(response, true);
        }
      } else if (table === "approve_article_publication" && request.headers.apikey === "local-fixture") {
        const approval = await readJson(request);
        assert.equal(approval.verified_digest, fixturePinDigest);
        assert.equal(approval.actor_id, editorId);
        assert.equal(approval.article_id, articleId);
        if (approval.expected_version !== article.version || trashed) {
          json(response, []);
        } else {
          article = {
            ...article,
            version: article.version + 1,
            status: approval.target_status,
            scheduled_at: approval.publish_at,
            published_at: approval.target_status === "published"
              ? article.published_at ?? new Date().toISOString() : article.published_at,
          };
          json(response, [article]);
        }
      } else if (url.pathname === "/auth/v1/user" && actor) {
        json(response, { id: actor.id, aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" });
      } else if (actor && table === "profiles" && filters.get("id") === `eq.${actor.id}`) {
        json(response, [actor]);
      } else if (actor && table === "profiles" && filters.get("order") === "created_at.asc") {
        json(response, Object.values(fixtureStudioActors).map((member) => ({ ...member, created_at: "2026-01-01T00:00:00Z" })));
      } else if (actor?.role === "editor_in_chief" && table === "articles" && !filters.has("id") && filters.get("status") === "eq.in_review") {
        json(response, !trashed && article.status === "in_review" ? [{ id: article.id, title: article.title }] : []);
      } else if (actor && table === "articles" && filters.get("id") === `eq.${articleId}`) {
        // Model the hosted SELECT policy so the app sees the same row visibility.
        const canRead = article.status === "published" || (actor.is_active && (
          ["admin", "editor_in_chief", "editor"].includes(actor.role) ||
          actor.can_review_facts || article.created_by === actor.id
        ));
        if (!canRead || trashed) {
          json(response, []);
          return true;
        }
        if (request.method === "PATCH") {
          const patch = await readJson(request);
          if (filters.get("version") !== `eq.${article.version}`) {
            json(response, []);
            return true;
          }
          article = { ...article, ...patch };
        }
        json(response, [article]);
      } else if (table === "frontpage_slots" && (request.method === "GET" || actor)) {
        if (request.method === "POST") {
          const [slot] = await readJson(request);
          hero = slot.slot_key === "hero" && slot.article_id === articleId;
        }
        json(response, hero ? [{ slot_key: "hero", article_id: articleId, collection_id: null }] : []);
      } else if (actor && table === "article_slug_redirects" && request.method === "POST") {
        const alias = await readJson(request);
        assert.equal(alias.article_id, articleId);
        redirects.add(alias.old_slug);
        json(response, null);
      } else if (actor && table === "activity_log" && request.method === "POST") {
        const activity = await readJson(request);
        if (activity.entity_id === articleId && activity.to_status) transitions.push(activity.to_status);
        json(response, null);
      } else if (actor && table === "article_revisions" && request.method === "POST") {
        json(response, []);
      } else if (actor && table === "move_articles_to_trash" && request.method === "POST") {
        assert.deepEqual(await readJson(request), { article_ids: [articleId] });
        trashed = true;
        hero = false;
        article = { ...article, status: "archived", version: article.version + 1 };
        json(response, [{ article_slug: article.slug }]);
      } else if (actor && table === "restore_trashed_article" && request.method === "POST") {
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

export function getFixtureEditorSession(actor = editor) {
  const session = {
    access_token: fixtureAccessToken(actor), refresh_token: "local-fixture-refresh", token_type: "bearer",
    expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: actor.id, aud: "authenticated" },
  };
  return {
    articleId,
    editorPath: `/studio/articles/${articleId}`,
    cookieName: "sb-127-auth-token",
    cookieValue: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
    backupKey: `rawabet:draft:${articleId}`,
  };
}

export function fixtureEditorCookie(actor) {
  const { cookieName, cookieValue } = getFixtureEditorSession(actor);
  return `${cookieName}=${cookieValue}`;
}

export function createFixtureActionInvoker(origin, path = getFixtureEditorSession().editorPath, actor = editor) {
  // Resolve server-action IDs from this production build. No hardcoded build IDs or live credentials.
  const manifest = JSON.parse(readFileSync(new URL("../../.next/server/server-reference-manifest.json", import.meta.url), "utf8"));
  const cookie = fixtureEditorCookie(actor);

  return async function invoke(exportedName, args, expected = /"ok":true/) {
    const entry = Object.entries(manifest.node).find(([, action]) => action.exportedName === exportedName);
    assert.ok(entry, `Server action ${exportedName} present in production`);
    const response = await fetch(origin + path, {
      method: "POST", redirect: "manual", body: JSON.stringify(args),
      headers: { origin, cookie, "next-action": entry[0], "content-type": "text/plain;charset=UTF-8" },
    });
    assert.equal(response.status, 200, exportedName);
    const result = await response.text();
    assert.match(result, expected, exportedName);
    return result;
  };
}

export async function verifyPublicationLifecycle(origin, fixture) {
  const invokeAction = createFixtureActionInvoker(origin);
  const invoke = (name, payload, expected) => invokeAction(name, [payload], expected);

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
  const publish = { articleId, expectedVersion: 1, nextStatus: "published" };
  await invoke("transitionArticleStatusAction", publish, /"code":"REVIEW_PIN"/);
  await invoke("transitionArticleStatusAction", { ...publish, reviewPin: "87654321" }, /"code":"REVIEW_PIN"/);
  await invoke("transitionArticleStatusAction", { ...publish, reviewPin: fixtureReviewPin });
  await invoke("transitionArticleStatusAction", { ...publish, reviewPin: fixtureReviewPin }, /"code":"CONFLICT"/);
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

  await invoke("transitionArticleStatusAction", { articleId, expectedVersion: 4, nextStatus: "published", reviewPin: fixtureReviewPin });
  await verifyPublicRoutes(nextSlug);
  await invoke("deleteArticleAction", articleId);
  assert.equal(fixture.state().trashed, true);
  await verifyPublicRoutes(null);
  await verifyArticle(firstSlug, 404);
  await verifyArticle(nextSlug, 404);

  await invoke("restoreTrashedArticleAction", articleId);
  assert.equal(fixture.state().trashed, false);
  const restoredResponse = await fetch(`${origin}/api/studio/views/article-edit?id=${articleId}`, {
    headers: { cookie: fixtureEditorCookie() },
  });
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
