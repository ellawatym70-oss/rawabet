import assert from "node:assert/strict";
import { test } from "node:test";
import { articleShareUrl, buildArticleShareLinks } from "./reader-share.ts";

test("share links carry one encoded Arabic article URL and no page parameters", () => {
  const title = "كيف نقرأ؟ & لماذا";
  const url = articleShareUrl("https://example.test", "كيف-نقرأ");
  assert.equal(url, "https://example.test/articles/%D9%83%D9%8A%D9%81-%D9%86%D9%82%D8%B1%D8%A3");

  const links = buildArticleShareLinks(url, title);
  assert.deepEqual(links.map(({ label }) => label), ["واتساب", "فيسبوك", "إكس"]);
  assert.equal(new URL(links[0]!.href).searchParams.get("text"), `${title}\n${url}`);
  assert.equal(new URL(links[1]!.href).searchParams.get("u"), url);
  assert.equal(new URL(links[2]!.href).searchParams.get("url"), url);
  assert.equal(new URL(links[2]!.href).searchParams.get("text"), title);
});
