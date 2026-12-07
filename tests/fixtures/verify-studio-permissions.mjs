import assert from "node:assert/strict";
import {
  createFixtureActionInvoker, fixtureEditorCookie, fixtureReviewPin, fixtureStudioActors, getFixtureEditorSession,
} from "./verify-publication-lifecycle.mjs";

export async function verifyStudioPermissions(origin, fixture) {
  const { articleId } = getFixtureEditorSession();
  const { owner, otherWriter, reviewer, admin, chief, editor, mediaManager, inactive } = fixtureStudioActors;
  fixture.useDraftOwner(owner);

  async function studioView(actor, view, status) {
    const response = await fetch(origin + "/api/studio/views/" + view, {
      headers: actor ? { cookie: fixtureEditorCookie(actor) } : {},
    });
    assert.equal(response.status, status, `${actor?.slug ?? "visitor"}: ${view}`);
    assert.match(response.headers.get("cache-control") ?? "", /private, no-store/);
    const data = await response.json();
    if (status !== 200) assert.equal(data.initialArticle, undefined);
    return data;
  }

  const editView = "article-edit?id=" + articleId;
  const draft = fixture.state();
  for (const [actor, status, editable] of [
    [null, 401], [inactive, 403], [otherWriter, 404], [mediaManager, 404],
    [owner, 200, true], [reviewer, 200, false], [editor, 200, true],
    [chief, 200, true], [admin, 200, true],
  ]) {
    const data = await studioView(actor, editView, status);
    if (status === 200) {
      assert.equal(data.initialArticle.title, draft.title);
      assert.equal(data.editable, editable);
      assert.equal(data.isAuthorOrCreator, actor === owner);
    }
  }

  await studioView(mediaManager, "media", 200);
  await studioView(mediaManager, "article-new?type=article", 403);
  await studioView(owner, "article-new?type=article", 200);
  await studioView(owner, "analytics", 403);
  await studioView(editor, "analytics", 200);
  await studioView(editor, "team", 403);
  await studioView(editor, "settings", 403);
  assert.equal((await studioView(chief, "team", 200)).canManage, false);
  assert.equal((await studioView(admin, "team", 200)).canManage, true);
  assert.equal((await studioView(chief, "settings", 200)).canEditSiteSettings, false);
  assert.equal((await studioView(admin, "settings", 200)).canEditSiteSettings, true);

  const invitePage = await fetch(origin + "/join");
  assert.equal(invitePage.status, 200);
  assert.equal(invitePage.headers.get("referrer-policy"), "no-referrer");
  assert.match(invitePage.headers.get("cache-control"), /no-store/);
  await invitePage.body?.cancel();
  const requests = await studioView(admin, "team-requests", 200);
  assert.equal(requests.requests[0].email, "applicant@example.test");
  assert.equal((await studioView(chief, "team-requests", 403)).requests, undefined);

  async function transition(actor, nextStatus, expected) {
    const invoke = createFixtureActionInvoker(origin, undefined, actor);
    await invoke("transitionArticleStatusAction", [{
      articleId, expectedVersion: fixture.state().version, nextStatus,
      reviewPin: fixtureReviewPin,
      scheduledAt: nextStatus === "scheduled" ? new Date(Date.now() + 60 * 60 * 1000).toISOString() : undefined,
    }], expected);
  }

  await transition(otherWriter, "in_review", /"code":"NOT_FOUND"/);
  for (const actor of [owner, reviewer]) {
    await transition(actor, "scheduled", /"code":"FORBIDDEN"/);
    await transition(actor, "published", /"code":"FORBIDDEN"/);
  }
  assert.deepEqual(fixture.state(), draft);
  await transition(owner, "in_review");
  assert.equal(fixture.state().status, "in_review");
  assert.equal(fixture.state().version, draft.version + 1);

  const chiefReview = createFixtureActionInvoker(origin, "/studio/review", chief);
  const editorReview = createFixtureActionInvoker(origin, "/studio/review", editor);
  const lockedPage = await fetch(origin + "/studio/review", { headers: { cookie: fixtureEditorCookie(chief) } });
  assert.equal(lockedPage.status, 200);
  assert.ok(!(await lockedPage.text()).includes(draft.title));
  const wrongPin = await chiefReview("openReviewQueueAction", ["87654321"], /رمز المراجعة غير صحيح/);
  assert.ok(!wrongPin.includes(draft.title));
  const deniedReview = await editorReview("openReviewQueueAction", [fixtureReviewPin], /قسم المراجعة متاح لرئيس التحرير فقط/);
  assert.ok(!deniedReview.includes(draft.title));
  const unlocked = await chiefReview("openReviewQueueAction", [fixtureReviewPin], new RegExp(draft.title));
  const visit = unlocked.match(/"visit":"([0-9]+\.[a-f0-9]+)"/)?.[1];
  assert.ok(visit);
  await chiefReview("loadReviewPreviewAction", ["invalid", articleId], /أعد فتح قسم المراجعة/);
  await editorReview("loadReviewPreviewAction", [visit, articleId], /أعد فتح قسم المراجعة/);
  const preview = await chiefReview("loadReviewPreviewAction", [visit, articleId], /"contentJson"/);
  assert.match(preview, new RegExp(draft.title));

  const comment = "أضف المصدر الأساسي قبل اعادة الإرسال.";
  const rejection = { id: articleId, version: fixture.state().version, comment };
  await chiefReview("returnReviewArticleAction", [visit, { ...rejection, comment: "  " }], /اكتب التعديلات المطلوبة/);
  await chiefReview("returnReviewArticleAction", [visit, { ...rejection, version: rejection.version - 1 }], /تغيّرت المادة/);
  assert.equal(fixture.state().status, "in_review");
  await chiefReview("returnReviewArticleAction", [visit, rejection]);
  assert.equal(fixture.state().status, "changes_requested");
  assert.equal(fixture.reviewComment(), comment);
  await transition(owner, "in_review");

  const factsInput = { articleId, expectedVersion: fixture.state().version, reviewed: true };
  const ownerAction = createFixtureActionInvoker(origin, undefined, owner);
  const reviewerAction = createFixtureActionInvoker(origin, undefined, reviewer);
  await ownerAction("toggleFactsReviewedAction", [factsInput], /"code":"FORBIDDEN"/);
  assert.equal(fixture.state().version, factsInput.expectedVersion);
  await reviewerAction("toggleFactsReviewedAction", [factsInput]);
  const reviewed = await studioView(reviewer, editView, 200);
  assert.equal(reviewed.editable, false);
  assert.equal(reviewed.initialArticle.facts_reviewed, true);
  assert.equal(reviewed.initialArticle.facts_reviewed_by, reviewer.id);

  for (const actor of [editor, admin]) {
    await transition(actor, "scheduled", /"code":"FORBIDDEN"/);
    await transition(actor, "published", /"code":"FORBIDDEN"/);
  }
  await transition(chief, "scheduled");
  assert.equal(fixture.state().status, "scheduled");
  const scheduled = fixture.state();
  await transition(editor, "draft", /"code":"FORBIDDEN"/);
  await transition(admin, "draft", /"code":"FORBIDDEN"/);
  assert.deepEqual(fixture.state(), scheduled);
  await transition(chief, "published");
  assert.equal(fixture.state().status, "published");
  const published = fixture.state();
  await transition(editor, "draft", /"code":"FORBIDDEN"/);
  await transition(editor, "archived", /"code":"FORBIDDEN"/);
  assert.deepEqual(fixture.state(), published);
  await transition(chief, "draft");
  assert.equal(fixture.state().status, "draft");
  fixture.useDraftOwner(chief);
  const publicResponse = await fetch(origin + "/api/public/articles/" + encodeURIComponent(fixture.state().slug));
  assert.equal(publicResponse.status, 404);
  await publicResponse.body?.cancel();
  console.log("Verified Studio session and role gates, draft visibility, fact-review delegation, and editorial status transitions.");
}
