import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEMO_ARTICLE_BLUEPRINTS,
  DEMO_COLLECTION_BLUEPRINT,
  getBundledDemoCoverPath,
  prepareDemoArticleRecord,
} from "./demo-seed.ts";

test("the sourced preview covers all six formats and can coexist with older demos", () => {
  const records = DEMO_ARTICLE_BLUEPRINTS.map((article) =>
    prepareDemoArticleRecord(article, "editor-fixture", "2026-12-03T10:00:00Z"));
  assert.equal(new Set(records.map((record) => record.type)).size, 6);
  assert.equal(new Set(records.map((record) => record.slug)).size, 6);
  assert.ok(records.every((record) =>
    record.slug.startsWith("demo-sourced-") &&
    record.is_demo &&
    record.kicker.startsWith("معاينة · ") &&
    !record.facts_reviewed));
  assert.deepEqual(
    [...DEMO_COLLECTION_BLUEPRINT.articleSlugs].sort(),
    records.map(({ slug }) => slug).sort(),
  );
});

test("preview cover lookup matches only a sourced demo storage path", () => {
  assert.equal(getBundledDemoCoverPath("demo/demo-sourced-australia-age-restrictions.png"), "/demo/cover-news.png");
  assert.equal(getBundledDemoCoverPath("2026/12/ordinary.png"), undefined);
  assert.equal(getBundledDemoCoverPath("demo/demo-news-attention-rules-guide.png"), undefined);
});
