import assert from "node:assert/strict";
import test from "node:test";
import { classifyDraftRecovery, reconcileDraftSave } from "./draft-save.ts";

test("restores drafts based on their article version rather than the browser clock", () => {
  const backup = { baseVersion: 3, draft: { title: "", content_json: { type: "doc" } } };
  assert.equal(classifyDraftRecovery(backup, 3), "restorable");
  assert.equal(classifyDraftRecovery(backup, 4), "version-mismatch");
  assert.equal(classifyDraftRecovery(backup, 2), "version-mismatch");
  assert.equal(classifyDraftRecovery(backup, null), "restorable");
});

test("keeps older backups without a known version out of automatic recovery", () => {
  assert.equal(classifyDraftRecovery({ draft: { title: "مسودة" } }, 3), "version-mismatch");
  assert.equal(classifyDraftRecovery(null, 3), "invalid");
  assert.equal(classifyDraftRecovery({ draft: {} }, 3), "invalid");
});

test("ignores a stored copy of the current draft, irrespective of JSON key order or base version", () => {
  const current = { title: "عنوان", content_json: { type: "doc", content: [{ type: "paragraph" }] } };
  const unchanged = { draft: { content_json: { content: [{ type: "paragraph" }], type: "doc" }, title: "عنوان" }, baseVersion: 1 };
  assert.equal(classifyDraftRecovery(unchanged, 2, current), "unchanged");

  const edited = { ...unchanged, draft: { ...unchanged.draft, title: "عنوان محلي مختلف" } };
  assert.equal(classifyDraftRecovery(edited, 2, current), "version-mismatch");
  assert.equal(classifyDraftRecovery(edited, 1, current), "restorable");
});

test("keeps edits and sources drafted while the earlier save was in flight", () => {
  const submitted = { title: "العنوان الأول", slug: "", sources: ["مصدر أول"] };
  const current = { ...submitted, title: "العنوان الحالي", sources: ["مصدر بديل"] };
  const result = reconcileDraftSave(submitted, current, {
    slug: "عنوان",
    savedSources: ["مصدر أول"],
  });
  assert.equal(result.hasPendingEdits, true);
  assert.deepEqual(result.draft, { ...current, slug: "عنوان" });
});

test("accepts normalized server fields and clears the pending flag when the saved snapshot is current", () => {
  const submitted = { title: "عنوان", slug: "", sources: ["المصدر"] };
  const result = reconcileDraftSave(submitted, submitted, {
    slug: "عنوان",
    savedSources: ["المصدر بعد الحفظ"],
  });
  assert.equal(result.hasPendingEdits, false);
  assert.deepEqual(result.draft, {
    title: "عنوان",
    slug: "عنوان",
    sources: ["المصدر بعد الحفظ"],
  });
});

test("keeps a link cleared while saving and adopts saved source IDs for unchanged sources", () => {
  const submitted = { slug: "الرابط-السابق", sources: [{ title: "المصدر" }] };
  const current = { ...submitted, slug: "" };
  const savedSources = [{ title: "المصدر", id: "fixture-source" }];
  const result = reconcileDraftSave(submitted, current, {
    slug: submitted.slug,
    savedSources,
  });
  assert.equal(result.hasPendingEdits, true);
  assert.deepEqual(result.draft, { slug: "", sources: savedSources });
});
