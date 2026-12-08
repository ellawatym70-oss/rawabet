import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildArticleJsonLd,
  buildRssXml,
  encodeSlugPathSegment,
  escapeXml,
  extractChapterOutline,
  safeDecodeSlug,
  sanitizeExternalHref,
  serializeJsonLd,
} from "./article-helpers.ts";

describe("Public article reader & SEO helpers", () => {
  it("extracts deterministic chapter outlines from chapterBreak nodes", () => {
    const doc = {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "مقدمة" }] },
        {
          type: "chapterBreak",
          attrs: { label: "الفصل الأول", title: "جذور الظاهرة" },
        },
        {
          type: "chapterBreak",
          attrs: { label: "", title: "نتائج التتبع الميداني" },
        },
        {
          type: "chapterBreak",
          attrs: { label: "", title: "   " },
        },
      ],
    };

    const chapters = extractChapterOutline(doc);
    assert.deepEqual(chapters, [
      { id: "chapter-1", index: 1, label: "الفصل الأول", title: "جذور الظاهرة" },
      { id: "chapter-2", index: 2, label: "", title: "نتائج التتبع الميداني" },
    ]);
  });

  it("validates external URLs strictly against http/https protocols", () => {
    assert.equal(sanitizeExternalHref("https://example.org/data.csv"), "https://example.org/data.csv");
    assert.equal(sanitizeExternalHref("http://example.org/doc"), "http://example.org/doc");
    assert.equal(sanitizeExternalHref("javascript:alert(1)"), null);
    assert.equal(sanitizeExternalHref("data:text/html,<script>1</script>"), null);
    assert.equal(sanitizeExternalHref(""), null);
  });

  it("builds Arabic NewsArticle/Article JSON-LD and escapes XSS script breakouts", () => {
    const jsonLd = buildArticleJsonLd(
      {
        type: "investigation",
        slug: "algo-study",
        title: "تحقيق </script><script>alert(1)</script> الخوارزميات",
        subtitle: "عنوان فرعي",
        excerpt: "ملخص موثق",
        publishedAt: "2026-11-26T10:00:00.000Z",
        updatedAt: "2026-11-26T12:00:00.000Z",
        coverImageUrl: "https://cdn.example.com/cover.jpg",
        sectionLabel: "تحقيقات",
        authors: [{ fullName: "د. ليلى الشريف", slug: "laila" }],
      },
      "https://rawabet.press"
    );

    assert.equal(jsonLd["@type"], "NewsArticle");
    assert.equal(jsonLd.inLanguage, "ar");
    assert.equal(
      jsonLd.mainEntityOfPage,
      "https://rawabet.press/articles/algo-study"
    );

    const serialized = serializeJsonLd(jsonLd);
    assert.equal(serialized.includes("</script>"), false);
    assert.equal(serialized.includes("\\u003c/script\\u003e"), true);
  });

  it("escapes XML entities cleanly and generates valid Arabic RSS 2.0 XML", () => {
    assert.equal(
      escapeXml(`Tom & Jerry <tag> "quote" 'single'`),
      "Tom &amp; Jerry &lt;tag&gt; &quot;quote&quot; &apos;single&apos;"
    );

    const xml = buildRssXml({
      siteName: "روابط",
      siteDescription: "منصة صحفية عربية & هادئة",
      siteUrl: "https://rawabet.press/",
      items: [
        {
          title: "تحقيق <خاص> حول الانتباه",
          slug: "attention-report",
          description: "وصف مختصر & موثق",
          publishedAt: "2026-11-26T10:00:00.000Z",
          sectionLabel: "تحقيقات",
        },
      ],
    });

    assert.equal(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), true);
    assert.equal(xml.includes("<rss version=\"2.0\""), true);
    assert.equal(xml.includes("<language>ar</language>"), true);
    assert.equal(
      xml.includes('href="https://rawabet.press/rss.xml" rel="self"'),
      true
    );
    assert.equal(
      xml.includes("<link>https://rawabet.press/articles/attention-report</link>"),
      true
    );
    assert.equal(xml.includes("<title>تحقيق &lt;خاص&gt; حول الانتباه</title>"), true);
    assert.equal(xml.includes("<description>وصف مختصر &amp; موثق</description>"), true);
  });

  it("decodes and single-encodes Arabic and already percent-encoded slugs without double encoding", () => {
    const rawArabic = "قبل-أن-تضغط-على-الرابط";
    const encodedOnce = encodeURIComponent(rawArabic);

    assert.equal(safeDecodeSlug(encodedOnce), rawArabic);
    assert.equal(safeDecodeSlug("%ZZ-broken"), "%ZZ-broken");
    assert.equal(encodeSlugPathSegment(rawArabic), encodedOnce);
    assert.equal(encodeSlugPathSegment(encodedOnce), encodedOnce);
    assert.equal(encodeSlugPathSegment("demo-article"), "demo-article");
  });
});
