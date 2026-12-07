import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const workflowUrl = new URL("../../src/app/studio/articles/workflow-actions.ts", import.meta.url);
const saveUrl = new URL("../../src/app/studio/articles/actions.ts", import.meta.url);
const curatorUrl = new URL("../../src/app/studio/taxonomy/actions.ts", import.meta.url);
const sourceRoot = new URL("../../src/", import.meta.url);
const stubs = new Set([
  "next/cache",
  "@/lib/auth/session",
  "@/lib/auth/review-authorization",
  "@/lib/cache/tags",
  "@/lib/supabase/server",
]);

// Keep the real action, policy and checklist. Replace the database, session and cache.
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if ([workflowUrl.href, saveUrl.href, curatorUrl.href].includes(context.parentURL)) {
      if (stubs.has(specifier)) return nextResolve(import.meta.url, context);
      if (specifier.startsWith("@/")) {
        return nextResolve(new URL(specifier.slice(2) + ".ts", sourceRoot).href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

const articleId = "ac39a526-61c3-4dd3-8610-b318558097af";
const editorId = "c4ce55fc-afe7-4d9b-8e0f-5ed8f7851e66";
let article;
let writes;
let revalidations;
let beforeSaveUpdate;
let historicalRevision;
let editorRole = "editor_in_chief";
let trashRpc;
let sources = [];
let coverMedia;

export async function getCurrentEditorialUser() {
  return { id: editorId, role: editorRole, full_name: "محرر الاختبار", is_active: true };
}

export async function verifyReviewAuthorization(profile, pin) {
  if (profile.role !== "editor_in_chief" || pin !== "12345678") {
    return { ok: false, error: "رمز المراجعة غير صحيح." };
  }
  return {
    ok: true,
    digest: "fixture",
    admin: {
      rpc(name, args) {
        assert.equal(name, "approve_article_publication");
        assert.equal(args.actor_id, editorId);
        assert.equal(args.verified_digest, "fixture");
        assert.equal(args.article_id, articleId);
        return {
          async maybeSingle() {
            if (args.expected_version !== article.version) return { data: null, error: null };
            const patch = {
              status: args.target_status,
              scheduled_at: args.publish_at,
              published_at: args.target_status === "published"
                ? article.published_at ?? new Date().toISOString() : article.published_at,
              version: article.version + 1,
            };
            article = { ...article, ...patch };
            writes.push({ table: "articles", values: patch });
            return { data: { ...article }, error: null };
          },
        };
      },
    },
  };
}

export function revalidatePath() {}

export function revalidateEditorialContent(options) {
  revalidations.push(options);
}

export async function createClient() {
  return {
    rpc(name, args) {
      assert.ok(trashRpc, `Unexpected RPC: ${name}`);
      return trashRpc(name, args);
    },
    from(table) {
      let patch;
      let inserted;
      const filters = new Map();
      const query = {
        select() { return query; },
        order() { return query; },
        in(key, values) {
          filters.set(key, values);
          return query;
        },
        delete() {
          assert.ok(["article_authors", "article_angles", "article_tags"].includes(table), table);
          return query;
        },
        eq(key, value) {
          filters.set(key, value);
          return query;
        },
        update(changes) {
          assert.equal(table, "articles");
          patch = changes;
          return query;
        },
        insert(values) {
          assert.ok(["articles", "article_authors", "activity_log", "article_revisions"].includes(table), table);
          inserted = values;
          writes.push({ table, values });
          return query;
        },
        async upsert(values, options) {
          assert.equal(table, "frontpage_slots");
          assert.deepEqual(options, { onConflict: "slot_key" });
          writes.push({ table, values });
          return { error: null };
        },
        async single() {
          assert.equal(table, "articles");
          assert.ok(inserted);
          assert.equal(article, null);
          article = {
            ...inserted,
            id: articleId,
            version: 1,
            published_at: null,
            scheduled_at: null,
          };
          return { data: { ...article }, error: null };
        },
        async maybeSingle() {
          if (table === "article_authors") return { data: null, error: null };
          if (table === "media") {
            assert.equal(filters.get("id"), article.cover_media_id);
            return { data: coverMedia, error: null };
          }
          if (table === "article_revisions") {
            if (!inserted) return { data: historicalRevision, error: null };
            assert.ok(inserted);
            return {
              data: { ...inserted, id: "fixture-revision", created_at: "2026-01-01T00:00:00.000Z" },
              error: null,
            };
          }
          assert.equal(table, "articles");
          assert.equal(filters.get("id"), articleId);
          if (patch) {
            assert.ok(filters.has("version"), "article updates must filter by version");
            beforeSaveUpdate?.();
            if (filters.get("version") !== article.version) {
              return { data: null, error: null };
            }
            article = { ...article, ...patch };
            writes.push({ table, values: patch });
          }
          return { data: { ...article }, error: null };
        },
        then(resolve) {
          if (table === "articles") {
            const data = filters.get("id")?.includes(article?.id) ? [{ id: article.id, status: article.status }] : [];
            return Promise.resolve({ data, error: null }).then(resolve);
          }
          assert.ok(["article_authors", "article_axes", "article_angles", "article_tags", "sources", "activity_log"].includes(table), table);
          if (table === "sources") {
            assert.equal(filters.get("article_id"), articleId);
            return Promise.resolve({ data: sources, error: null }).then(resolve);
          }
          return Promise.resolve({ data: [], error: null }).then(resolve);
        },
      };
      return query;
    },
  };
}

function contentWithImageAlt(alt) {
  return {
    type: "doc",
    content: [
      { type: "blockquote", content: [{ type: "editorialImage", attrs: { alt } }] },
    ],
  };
}

test("editorial publishing and concurrent draft saves", async (t) => {
  let transitionArticleStatusAction;
  let restoreArticleRevisionAction;
  let saveArticleDraftAction;
  let deleteArticleAction;
  let bulkArticlesAction;
  let restoreTrashedArticleAction;
  let updateFrontpageSlotsAction;
  try {
    ({ transitionArticleStatusAction, restoreArticleRevisionAction } = await import(workflowUrl.href));
    ({ saveArticleDraftAction, deleteArticleAction, bulkArticlesAction, restoreTrashedArticleAction } = await import(saveUrl.href));
    ({ updateFrontpageSlotsAction } = await import(curatorUrl.href));
  } finally {
    hooks.deregister();
  }

  await t.test("article deletion uses the trash RPC and invalidates public article and frontpage caches", async () => {
    editorRole = "writer";
    revalidations = [];
    try {
      trashRpc = (name, args) => {
        assert.equal(name, "move_articles_to_trash");
        assert.deepEqual(args, { article_ids: [articleId] });
        return { data: [{ article_slug: "fixture-article" }], error: null };
      };
      assert.equal((await deleteArticleAction(articleId)).ok, true);
      assert.deepEqual(revalidations, [{ affectsFrontpage: true, affectsArticlesList: true }, { slug: "fixture-article" }]);

      revalidations = [];
      trashRpc = (_name, args) => {
        assert.deepEqual(args, { article_ids: [articleId] });
        return { data: [], error: null };
      };
      const rejected = await bulkArticlesAction({ articleIds: [articleId, articleId], operation: "delete" });
      assert.equal(rejected.ok, false);
      assert.deepEqual(revalidations, []);
    } finally {
      editorRole = "editor";
      trashRpc = undefined;
    }
  });

  await t.test("restoring handles denied roles and honours the database expiry decision", async () => {
    assert.equal((await restoreTrashedArticleAction(articleId)).ok, false);
    editorRole = "editor_in_chief";
    try {
      for (const allowed of [false, true]) {
        trashRpc = (name, args) => {
          assert.equal(name, "restore_trashed_article");
          assert.deepEqual(args, { article_id: articleId });
          return { data: allowed, error: null };
        };
        assert.equal((await restoreTrashedArticleAction(articleId)).ok, allowed);
      }
    } finally {
      editorRole = "editor";
      trashRpc = undefined;
    }
  });

  await t.test("creates, publishes, and archives the first article in an empty studio", async () => {
    article = null;
    writes = [];
    revalidations = [];
    editorRole = "editor_in_chief";
    try {
      const saved = await saveArticleDraftAction({
        title: "مادة لاختبار دورة النشر",
        excerpt: "ملخص محلي مخصص لاختبار إجراءات المحرر.",
        content_json: {
          type: "doc",
          content: [{
            type: "paragraph",
            content: [{ type: "text", text: "هذه فقرة معزولة تسمح باختبار دورة الحفظ والنشر والأرشفة." }],
          }],
        },
      });
      assert.equal(saved.ok, true, saved.error);
      assert.equal(saved.articleId, articleId);
      assert.equal(article.status, "draft");
      assert.equal(saved.version, 1);
      assert.ok(writes.some(({ table, values }) =>
        table === "article_authors" && values[0].user_id === editorId && values[0].author_role === "primary"));
      assert.deepEqual(revalidations, []);

      const published = await transitionArticleStatusAction({
        articleId, expectedVersion: saved.version, nextStatus: "published", reviewPin: "12345678",
      });
      assert.equal(published.ok, true, published.error);
      assert.equal(published.status, "published");
      assert.ok(published.publishedAt);

      const archived = await transitionArticleStatusAction({
        articleId, expectedVersion: published.version, nextStatus: "archived",
      });
      assert.equal(archived.ok, true, archived.error);
      assert.equal(article.status, "archived");
      assert.deepEqual(
        writes.filter(({ table }) => table === "activity_log").map(({ values }) => values.action),
        ["created", "published", "archived"],
      );
      assert.deepEqual(revalidations.map(({ slug }) => slug), [saved.slug, saved.slug]);
    } finally {
      editorRole = "editor";
    }
  });

  await t.test("blocks publication decisions from editor and admin sessions", async () => {
    article = { id: articleId, version: 1, status: "in_review", created_by: editorId };
    writes = [];
    for (const role of ["editor", "admin"]) {
      editorRole = role;
      for (const nextStatus of ["ready", "changes_requested", "scheduled", "published"]) {
        const result = await transitionArticleStatusAction({
          articleId, expectedVersion: 1, nextStatus, reviewNote: "مطلوب تعديل النص",
        });
        assert.equal(result.code, "FORBIDDEN");
      }
    }
    assert.deepEqual(writes, []);
  });

  editorRole = "editor_in_chief";
  for (const nextStatus of ["scheduled", "published"]) {
    await t.test(`checks all six formats before moving a draft to ${nextStatus}`, async (formats) => {
      const documentedSource = { title: "مرجع محلي لاختبار التوثيق", url: null };
      const cases = [
        { type: "news", failures: ["type_requirements"], typeData: { source_name: "جهة الاختبار" } },
        { type: "article", failures: ["cover_alt_text"], needsCover: true },
        { type: "story", failures: ["body_content"], needsBody: true },
        { type: "interview", initialTypeData: { guest_name: "ضيف الاختبار" }, failures: ["type_requirements"],
          typeData: { guest_name: "ضيف الاختبار", guest_role: "باحث" } },
        { type: "investigation", failures: ["type_requirements", "source_attribution"],
          typeData: { methodology: "مقارنة سجلات الاختبار" }, needsSource: true },
        { type: "data_report", failures: ["type_requirements", "source_attribution"],
          typeData: { data_source: "بيانات الاختبار المحلية" }, needsSource: true },
      ];

      for (const scenario of cases) {
        await formats.test(scenario.type, async () => {
          const body = "هذه فقرة عربية مخصصة لاختبار شروط النشر الخاصة بكل قسم.";
          const content = {
            type: "doc",
            content: [{ type: "paragraph", content: [{ type: "text", text: body }] }],
          };
          writes = [];
          revalidations = [];
          article = {
            id: articleId,
            created_by: editorId,
            version: 1,
            status: "draft",
            type: scenario.type,
            title: "مادة اختبار تحريرية",
            excerpt: "ملخص واضح لغرض اختبار بوابة النشر والجدولة",
            slug: "publish-quality-fixture",
            content_json: scenario.needsBody ? { type: "doc", content: [] } : content,
            content_text: scenario.needsBody ? "" : body,
            type_data: scenario.initialTypeData ?? {},
            cover_media_id: scenario.needsCover ? "fixture-cover" : null,
            scheduled_at: null,
            published_at: null,
          };
          coverMedia = scenario.needsCover ? { alt_text: " " } : undefined;
          sources = scenario.needsSource ? [{ title: " ", url: null }] : [];
          const input = {
            articleId,
            expectedVersion: 1,
            nextStatus,
            scheduledAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(), reviewPin: "12345678",
          };
          const expectRejection = async (keys) => {
            const result = await transitionArticleStatusAction(input);
            assert.equal(result.ok, false);
            assert.equal(result.code, "QUALITY_GATE");
            assert.deepEqual(
              result.gate.items.filter(({ required, passed }) => required && !passed).map(({ key }) => key),
              keys,
            );
            assert.equal(article.status, "draft");
            assert.equal(article.version, 1);
            assert.deepEqual(writes, []);
            assert.deepEqual(revalidations, []);
          };

          try {
            await expectRejection(scenario.failures);
            article.type_data = scenario.typeData ?? {};
            if (scenario.needsCover) coverMedia = { alt_text: "كتب على طاولة" };
            if (scenario.needsBody) {
              article.content_json = content;
              article.content_text = body;
            }
            if (scenario.needsSource) {
              await expectRejection(["source_attribution"]);
              sources = [documentedSource];
            }
            if (scenario.type === "data_report") {
              const blocks = ["pullStatBlock", "dataChartBlock"].map((type) => ({
                type,
                attrs: { sourceName: documentedSource.title },
              }));
              article.content_json = { ...content, content: [...content.content, ...blocks] };
              for (const block of blocks) {
                block.attrs.sourceName = " ";
                await expectRejection(["source_attribution"]);
                block.attrs.sourceName = documentedSource.title;
              }
            }
            const accepted = await transitionArticleStatusAction(input);
            assert.equal(accepted.ok, true, accepted.error);
            assert.equal(article.status, nextStatus);
            assert.equal(article.version, 2);
          } finally {
            coverMedia = undefined;
            sources = [];
          }
        });
      }
    });

    await t.test(nextStatus, async () => {
      writes = [];
      revalidations = [];
      article = {
        id: articleId,
        created_by: editorId,
        version: 1,
        status: "draft",
        type: "article",
        title: "مادة اختبار تحريرية",
        excerpt: "ملخص واضح لغرض اختبار بوابة النشر والجدولة",
        slug: "publishing-workflow-test",
        content_json: contentWithImageAlt("  "),
        content_text: "متن تحريري مكتمل بطول كافٍ للمرور من بوابة النشر.",
        cover_media_id: null,
        scheduled_at: null,
        published_at: null,
      };
      const scheduledAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      const input = { articleId, expectedVersion: 1, nextStatus, scheduledAt };
      const rejected = await transitionArticleStatusAction(input);
      assert.equal(rejected.ok, false);
      assert.equal(rejected.code, "QUALITY_GATE");
      assert.equal(rejected.gate.items.find((item) => item.key === "inline_image_alt_text").passed, false);
      assert.equal(article.status, "draft");
      assert.equal(article.version, 1);
      assert.deepEqual(writes, []);
      assert.deepEqual(revalidations, []);

      article.content_json = contentWithImageAlt("كتب مرتبة على طاولة");
      article.version = 2;
      for (const reviewPin of [undefined, "87654321"]) {
        const locked = await transitionArticleStatusAction({ ...input, expectedVersion: 2, reviewPin });
        assert.equal(locked.code, "REVIEW_PIN");
        assert.equal(article.version, 2);
      }
      const accepted = await transitionArticleStatusAction({ ...input, expectedVersion: 2, reviewPin: "12345678" });
      assert.equal(accepted.ok, true, accepted.error);
      assert.equal(accepted.status, nextStatus);
      assert.equal(article.status, nextStatus);
      assert.equal(article.version, 3);
      assert.equal(article.scheduled_at, nextStatus === "scheduled" ? scheduledAt : null);
      assert.equal(Boolean(article.published_at), nextStatus === "published");
      assert.equal(accepted.revision?.version, nextStatus === "published" ? 3 : undefined);
      assert.ok(writes.some(({ table, values }) =>
        table === "activity_log" && values.from_status === "draft" && values.to_status === nextStatus));
      assert.deepEqual(revalidations.map(({ slug }) => slug),
        nextStatus === "published" ? [article.slug] : []);

      if (nextStatus === "scheduled") {
        const cancelled = await transitionArticleStatusAction({
          articleId, expectedVersion: accepted.version, nextStatus: "draft",
        });
        assert.equal(cancelled.ok, true, cancelled.error);
        assert.equal(cancelled.status, "draft");
        assert.equal(cancelled.scheduledAt, null, "Cancelling a schedule clears its saved time");
        assert.equal(article.scheduled_at, null);
        assert.equal(article.version, 4);
        assert.ok(writes.some(({ table, values }) =>
          table === "activity_log" && values.from_status === "scheduled" && values.to_status === "draft"));
        assert.deepEqual(revalidations, []);
      }
    });
  }

  await t.test("the frontpage curator only promotes a published article and refreshes the public lists", async () => {
    editorRole = "editor";
    writes = [];
    revalidations = [];
    article = { id: articleId, status: "published" };
    const hero = { slot_key: "hero", article_id: articleId, collection_id: null };

    const forbidden = await updateFrontpageSlotsAction({ slots: [hero] });
    assert.equal(forbidden.ok, false);
    assert.deepEqual(writes, []);
    assert.deepEqual(revalidations, []);

    editorRole = "editor_in_chief";
    try {
      const duplicate = await updateFrontpageSlotsAction({ slots: [hero, { ...hero, slot_key: "triad_1" }] });
      assert.equal(duplicate.ok, false);
      article.status = "draft";
      const draft = await updateFrontpageSlotsAction({ slots: [hero] });
      assert.equal(draft.ok, false);
      assert.deepEqual(writes, []);
      assert.deepEqual(revalidations, []);

      article.status = "published";
      const published = await updateFrontpageSlotsAction({ slots: [hero] });
      assert.equal(published.ok, true, published.error);
      assert.deepEqual(writes[0], { table: "frontpage_slots", values: [{ ...hero, updated_by: editorId }] });
      assert.ok(writes.some(({ table, values }) => table === "activity_log" && values.entity_type === "frontpage"));
      assert.deepEqual(revalidations, [{ affectsFrontpage: true, affectsArticlesList: true, affectsCollections: true }]);
    } finally {
      editorRole = "editor";
    }
  });

  for (const alreadySaved of [true, false]) {
    await t.test(alreadySaved ? "saving from an older tab" : "a save races the version check", async () => {
      writes = [];
      revalidations = [];
      article = {
        id: articleId,
        created_by: editorId,
        status: "draft",
        slug: "publishing-workflow-test",
        version: 1,
        title: "العنوان السابق",
      };
      const saveFromOtherTab = () => {
        article = { ...article, version: 2, title: "العنوان الأحدث" };
      };
      if (alreadySaved) saveFromOtherTab();
      else beforeSaveUpdate = saveFromOtherTab;

      try {
        const result = await saveArticleDraftAction({
          id: articleId,
          expectedVersion: 1,
          title: "تعديلات التبويب الأول",
        });
        assert.equal(result.ok, false);
        assert.equal(result.code, "CONFLICT");
        assert.equal(result.currentVersion, 2);
        assert.equal(article.title, "العنوان الأحدث");
        assert.deepEqual(writes, []);
        assert.deepEqual(revalidations, []);
      } finally {
        beforeSaveUpdate = undefined;
      }
    });
  }

  for (const status of ["published", "draft"]) {
    await t.test(`restoring a ${status} article updates the appropriate caches`, async () => {
      writes = [];
      revalidations = [];
      article = { id: articleId, created_by: editorId, status, slug: "المادة", version: 3 };
      historicalRevision = {
        version: 2,
        snapshot_json: {
          title: "عنوان مستعاد",
          content_json: { type: "doc", content: [{ type: "paragraph" }] },
        },
      };
      try {
        const result = await restoreArticleRevisionAction({
          articleId, revisionId: "fixture-revision", expectedVersion: 3,
        });
        assert.equal(result.ok, true);
        assert.equal(article.title, "عنوان مستعاد");
        assert.deepEqual(revalidations, status === "published" ? [
          { slug: article.slug, affectsFrontpage: true, affectsArticlesList: true },
        ] : []);
      } finally {
        historicalRevision = undefined;
      }
    });
  }
});
