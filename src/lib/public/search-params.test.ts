import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSearchParams } from "./search-params.ts";

test("keeps Arabic text and filters from a bookmarked search", () => {
  assert.deepEqual(
    parseSearchParams(new URLSearchParams("q= الشاشات &type=story&angle=الأسرة&page=2")),
    { q: "الشاشات", type: "story", angleSlug: "الأسرة", page: 2 },
  );
});

test("normalizes invalid filters and page numbers", () => {
  for (const page of ["0", "-1", "2abc", "999999999999999999", "1.5"]) {
    assert.deepEqual(
      parseSearchParams(new URLSearchParams({ type: "draft", page })),
      { q: "", type: undefined, angleSlug: undefined, page: 1 },
    );
  }
});
