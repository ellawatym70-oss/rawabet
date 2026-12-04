import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateReadingTimeMinutes,
  detectImageMimeFromBytes,
  extractPlainTextFromTipTap,
  generateEditorialSlug,
  MAX_MEDIA_SIZE_BYTES,
  validateMediaUpload,
} from "./helpers.ts";

describe("Editorial domain helpers", () => {
  it("extracts plain text across standard and custom TipTap blocks", () => {
    const doc = {
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: "مقدمة التحقيق" }],
        },
        {
          type: "paragraph",
          content: [
            { type: "text", text: "يقضي المراهقون ساعات طويلة" },
            { type: "hardBreak" },
            {
              type: "glossaryTerm",
              attrs: {
                term: "اقتصاد الانتباه",
                explanation: "منظومة تحويل تركيز الإنسان إلى سلعة رقمية.",
              },
            },
            { type: "text", text: "أمام المقاطع القصيرة." },
          ],
        },
        {
          type: "pullStatBlock",
          attrs: {
            value: "68%",
            label: "نسبة التحقق من الهاتف خلال أول خمس دقائق",
            sourceName: "مركز أبحاث الاتزان الرقمي",
            sourceUrl: "https://example.org/study",
          },
        },
        {
          type: "qaBlock",
          attrs: {
            speaker: "د. سارة المنصور",
            question: "كيف تتأثر جودة النوم؟",
            answer: "الضوء الأزرق والتفاعل الليلي يؤخران إفراز الميلاتونين.",
          },
        },
        {
          type: "youtubeBlock",
          attrs: {
            videoId: "dQw4w9WgXcQ",
            title: "شهادة ميدانية حول قطع الإشعارات",
            caption: "تقرير مصور مدته ثلاث دقائق",
          },
        },
        {
          type: "image",
          attrs: {
            mediaId: "media-1",
            src: "https://example.org/img.png",
            alt: "هاتف موضوع في غرفة هادئة",
            caption: "لقطة أرشيفية",
            credit: "روابط",
          },
        },
        {
          type: "editorialImage",
          attrs: {
            mediaId: "media-2",
            src: "https://example.org/hero.png",
            alt: "غرفة دراسة خالية من الهواتف",
            caption: "لقطة من فصل الدراسة الهادئ",
            credit: "عدسة محمد طارق",
            layout: "wide",
          },
        },
        {
          type: "chapterBreak",
          attrs: { label: "الفصل الثاني", title: "اقتصاد الإشعارات" },
        },
        {
          type: "calloutBox",
          attrs: {
            variant: "methodology",
            title: "كيف فحصنا التطبيقات؟",
            body: "راقبنا 20 تطبيقاً لمدة 14 يوماً.",
            sourceLabel: "وثيقة المختبر",
          },
        },
        {
          type: "timelineBlock",
          attrs: {
            title: "تطور الميزة",
            items: [
              {
                date: "2018",
                heading: "إطلاق السحب اللانهائي",
                detail: "تضاعف متوسط البقاء اليومي",
              },
            ],
          },
        },
        {
          type: "dataChartBlock",
          attrs: {
            title: "متوسط الساعات اليومية",
            unit: "ساعة",
            sourceName: "مرصد الشباب",
            rows: [{ label: "المراهقون", value: 5.4 }],
          },
        },
        {
          type: "relatedArticleBlock",
          attrs: {
            articleId: "art-1",
            slug: "related-slug",
            title: "قصة سبعة أيام بلا شاشات",
          },
        },
        { type: "editorialDivider" },
      ],
    };

    const text = extractPlainTextFromTipTap(doc);
    assert.ok(text.includes("مقدمة التحقيق"));
    assert.ok(text.includes("يقضي المراهقون ساعات طويلة"));
    assert.ok(text.includes("اقتصاد الانتباه"));
    assert.ok(!text.includes("سلعة رقمية"));
    assert.ok(text.includes("أمام المقاطع القصيرة."));
    assert.ok(text.includes("68%"));
    assert.ok(text.includes("مركز أبحاث الاتزان الرقمي"));
    assert.ok(text.includes("د. سارة المنصور"));
    assert.ok(text.includes("كيف تتأثر جودة النوم؟"));
    assert.ok(text.includes("يؤخران إفراز الميلاتونين"));
    assert.ok(text.includes("شهادة ميدانية حول قطع الإشعارات"));
    assert.ok(text.includes("هاتف موضوع في غرفة هادئة"));
    assert.ok(text.includes("لقطة من فصل الدراسة الهادئ"));
    assert.ok(text.includes("عدسة محمد طارق"));
    assert.ok(text.includes("اقتصاد الإشعارات"));
    assert.ok(text.includes("كيف فحصنا التطبيقات؟"));
    assert.ok(text.includes("تطور الميزة"));
    assert.ok(text.includes("إطلاق السحب اللانهائي"));
    assert.ok(text.includes("مرصد الشباب"));
    assert.ok(text.includes("قصة سبعة أيام بلا شاشات"));
    assert.equal(extractPlainTextFromTipTap(null), "");
    assert.equal(extractPlainTextFromTipTap({}), "");
  });

  it("calculates Arabic reading time at ~200 words/min with minimum of 1", () => {
    assert.equal(calculateReadingTimeMinutes(""), 1);
    assert.equal(calculateReadingTimeMinutes("كلمة واحدة"), 1);

    const words200 = Array.from({ length: 200 }, () => "انتباه").join(" ");
    assert.equal(calculateReadingTimeMinutes(words200), 1);

    const words201 = Array.from({ length: 201 }, () => "انتباه").join(" ");
    assert.equal(calculateReadingTimeMinutes(words201), 2);

    const words550 = Array.from({ length: 550 }, () => "روابط").join(" ");
    assert.equal(calculateReadingTimeMinutes(words550), 3);
  });

  it("generates clean URL-safe slugs preserving Arabic letters and stripping unsafe characters", () => {
    assert.equal(
      generateEditorialSlug("كيف تسرقُ الخوارزميّاتُ انتباهَنا؟ (2026)!"),
      "كيف-تسرق-الخوارزميات-انتباهنا-2026"
    );
    assert.equal(
      generateEditorialSlug("  Screen Time   &  Wellbeing / Part 1  "),
      "screen-time-wellbeing-part-1"
    );

    const fallback = generateEditorialSlug("??? ### !!!");
    assert.ok(fallback.length >= 4);
    assert.ok(!/[\s?#/%&<>]/.test(fallback));
  });

  it("validates media uploads strictly: blocks videos with YouTube guidance, rejects >5MB and missing altText", () => {
    const videoRes = validateMediaUpload({
      mimeType: "video/mp4",
      sizeBytes: 1024,
      altText: "فيديو",
    });
    assert.equal(videoRes.valid, false);
    assert.equal(
      videoRes.error,
      "الفيديوهات تُضاف عبر رابط يوتيوب داخل المحرر لتوفير الاستهلاك."
    );

    const svgRes = validateMediaUpload({
      mimeType: "image/svg+xml",
      sizeBytes: 1024,
      altText: "رسم",
    });
    assert.equal(svgRes.valid, false);

    const hugeRes = validateMediaUpload({
      mimeType: "image/png",
      sizeBytes: MAX_MEDIA_SIZE_BYTES + 1,
      altText: "صورة كبيرة",
    });
    assert.equal(hugeRes.valid, false);

    const noAltRes = validateMediaUpload({
      mimeType: "image/jpeg",
      sizeBytes: 50_000,
      altText: "   ",
    });
    assert.equal(noAltRes.valid, false);

    const okRes = validateMediaUpload({
      mimeType: "image/webp",
      sizeBytes: 250_000,
      altText: "طفل يقرأ كتاباً ورقياً في مكتبة هادئة",
      caption: "وقت القراءة في المكتبة",
      credit: "أرشيف روابط",
      license: "ملكية خاصة",
    });
    assert.equal(okRes.valid, true);
  });

  it("requires a caption, an image credit, and a license on new uploads", () => {
    const image = {
      mimeType: "image/jpeg",
      sizeBytes: 50_000,
      altText: "كتب على طاولة",
      caption: "وقت القراءة في المكتبة",
      credit: "أرشيف روابط",
      license: "ملكية خاصة",
    };

    for (const [field, code] of [
      ["caption", "MISSING_CAPTION"],
      ["credit", "MISSING_CREDIT"],
      ["license", "MISSING_LICENSE"],
    ] as const) {
      const result = validateMediaUpload({ ...image, [field]: "   " });
      assert.equal(result.valid, false, field);
      if (!result.valid) assert.equal(result.code, code);
    }
  });

  it("detects valid image magic bytes and rejects spoofed headers", () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
    const webpBytes = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    ]);
    const mp4Spoof = new Uint8Array([
      0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32,
    ]);

    assert.equal(detectImageMimeFromBytes(pngBytes), "image/png");
    assert.equal(detectImageMimeFromBytes(jpgBytes), "image/jpeg");
    assert.equal(detectImageMimeFromBytes(webpBytes), "image/webp");
    assert.equal(detectImageMimeFromBytes(mp4Spoof), null);
  });
});
