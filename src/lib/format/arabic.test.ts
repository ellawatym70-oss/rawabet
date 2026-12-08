import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildPublicNavigation,
  FIXED_NAV_SECTIONS,
  formatArabicDate,
  formatEditorialNumber,
  formatReadingTime,
  getSectionByUrlSlug,
  getSectionUrlByType,
} from "./arabic.ts";

describe("Arabic editorial formatting utilities", () => {
  it("formats numbers in Arabic-Indic or Western numerals accurately", () => {
    assert.equal(formatEditorialNumber(2026, "arabic_indic").replace(/[,٬]/g, ""), "٢٠٢٦");
    assert.equal(formatEditorialNumber(2026, "western").replace(/,/g, ""), "2026");
    assert.equal(formatEditorialNumber("14 مادة منشورة", "arabic_indic"), "١٤ مادة منشورة");
    assert.equal(formatEditorialNumber("١٤ مادة منشورة", "western"), "14 مادة منشورة");
  });

  it("formats calm Arabic dates cleanly and handles empty/invalid dates", () => {
    assert.equal(formatArabicDate(null, "arabic_indic"), "");
    assert.equal(formatArabicDate("invalid-date", "western"), "");

    const arabicIndic = formatArabicDate("2026-11-26T10:00:00Z", "arabic_indic");
    assert.match(arabicIndic, /٢٦/);
    assert.match(arabicIndic, /٢٠٢٦/);
    assert.match(arabicIndic, /نوفمبر|تشرين/);

    const western = formatArabicDate("2026-11-26T10:00:00Z", "western");
    assert.match(western, /26/);
    assert.match(western, /2026/);
  });

  it("formats Arabic reading durations with proper singular/dual/plural forms", () => {
    assert.equal(formatReadingTime(1, "arabic_indic"), "دقيقة واحدة للقراءة");
    assert.equal(formatReadingTime(2, "arabic_indic"), "دقيقتان للقراءة");
    assert.equal(formatReadingTime(5, "arabic_indic"), "٥ دقائق قراءة");
    assert.equal(formatReadingTime(5, "western"), "5 دقائق قراءة");
    assert.equal(formatReadingTime(14, "arabic_indic"), "١٤ دقيقة قراءة");
  });
});

describe("Public navigation registry & Fixed+Dynamic builder", () => {
  it("maps fixed & dynamic journalistic types to canonical section slugs and URLs", () => {
    assert.equal(FIXED_NAV_SECTIONS.length, 3);
    assert.equal(getSectionUrlByType("news"), "/sections/news");
    assert.equal(getSectionUrlByType("investigation"), "/sections/investigations");
    assert.equal(getSectionUrlByType("article"), "/sections/articles");
    assert.equal(getSectionUrlByType("story"), "/sections/stories");
    assert.equal(getSectionUrlByType("interview"), "/sections/interviews");
    assert.equal(getSectionUrlByType("data_report"), "/sections/data-reports");

    assert.equal(getSectionByUrlSlug("investigations")?.type, "investigation");
    assert.equal(getSectionByUrlSlug("data-reports")?.label, "تقارير");
    assert.equal(getSectionByUrlSlug("unknown-section"), null);
    assert.equal(getSectionByUrlSlug("axes"), null);
  });

  it("keeps ONLY the 4 fixed items when zero dynamic items are published", () => {
    const nav = buildPublicNavigation({
      story: 0,
      interview: 0,
      data_report: 0,
      collections: 0,
    });

    assert.deepEqual(
      nav.primaryItems.map((i) => i.label),
      ["الرئيسية", "أخبار", "تحقيقات", "مقالات"]
    );
    assert.deepEqual(nav.overflowItems, []);
  });

  it("appends up to 2 active dynamic items inline without overflow", () => {
    const nav = buildPublicNavigation({
      story: 3,
      interview: 0,
      data_report: 0,
      collections: 1,
    });

    assert.deepEqual(
      nav.primaryItems.map((i) => i.label),
      ["الرئيسية", "أخبار", "تحقيقات", "مقالات", "قصص", "ملفات خاصة"]
    );
    assert.deepEqual(nav.overflowItems, []);
  });

  it("moves dynamic items beyond the first 2 into overflowItems cleanly", () => {
    const nav = buildPublicNavigation({
      story: 2,
      interview: 1,
      data_report: 4,
      collections: 1,
    });

    assert.deepEqual(
      nav.primaryItems.map((i) => i.label),
      ["الرئيسية", "أخبار", "تحقيقات", "مقالات", "قصص", "حوارات"]
    );
    assert.deepEqual(
      nav.overflowItems.map((i) => ({ label: i.label, href: i.href })),
      [
        { label: "تقارير", href: "/sections/data-reports" },
        { label: "ملفات خاصة", href: "/collections" },
      ]
    );
  });
});
