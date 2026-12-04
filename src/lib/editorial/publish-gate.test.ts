import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluatePublishChecklist } from "./publish-gate.ts";

describe("Type-Aware Pre-Publish Quality Gate (evaluatePublishChecklist)", () => {
  const baseValidArticle = {
    title: "كيف يؤثر التصميم الإدماني على نوم المراهقين؟",
    excerpt:
      "قراءة موثقة في آليات الإشعارات والتمرير اللانهائي وتأثيرها على جودة النوم والانتباه.",
    type: "article" as const,
    contentText:
      "يمثل الانتباه المورد الأثمن في الاقتصاد الرقمي المعاصر، حيث تتنافس المنصات على إبقاء المستخدم متصلاً لأطول وقت ممكن.",
    contentJson: {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "نص تحريري متكامل." }],
        },
      ],
    },
    coverMediaId: null,
    coverAltText: null,
    typeData: {},
    sources: [],
    factsReviewed: true,
    hasAuthor: true,
  };

  it("allows publishing valid text-only articles and stories without requiring axes or sources", () => {
    const articleRes = evaluatePublishChecklist(baseValidArticle);
    assert.equal(articleRes.canPublish, true);
    assert.equal(
      articleRes.items.some((i) => (i.key as string) === "type_and_axis"),
      false
    );

    const storyRes = evaluatePublishChecklist({
      ...baseValidArticle,
      type: "story",
    });
    assert.equal(storyRes.canPublish, true);
  });

  it("blocks publishing when title, excerpt, or body length is missing or too short", () => {
    const res = evaluatePublishChecklist({
      ...baseValidArticle,
      title: "قصير",
      excerpt: "مقتضب",
      contentText: "نص قصير جداً",
    });

    assert.equal(res.canPublish, false);
    assert.equal(
      res.items.find((i) => i.key === "title_and_excerpt")?.passed,
      false
    );
    assert.equal(
      res.items.find((i) => i.key === "body_content")?.passed,
      false
    );
  });

  it("blocks publishing when a cover image is attached without non-empty alt text", () => {
    const missingAlt = evaluatePublishChecklist({
      ...baseValidArticle,
      coverMediaId: "media-1",
      coverAltText: "   ",
    });
    assert.equal(missingAlt.canPublish, false);
    assert.equal(
      missingAlt.items.find((i) => i.key === "cover_alt_text")?.passed,
      false
    );

    const withAlt = evaluatePublishChecklist({
      ...baseValidArticle,
      coverMediaId: "media-1",
      coverAltText: "شخص يقرأ كتاباً ورقياً بعيداً عن الهاتف",
    });
    assert.equal(withAlt.canPublish, true);
  });

  it("requires alt text for every inline image, including legacy and nested images", () => {
    for (const type of ["image", "editorialImage"]) {
      for (const attrs of [undefined, { alt: "   " }]) {
        const result = evaluatePublishChecklist({
          ...baseValidArticle,
          contentJson: {
            type: "doc",
            content: [
              { type: "editorialImage", attrs: { alt: "كتب على طاولة" } },
              { type: "blockquote", content: [{ type, attrs }] },
            ],
          },
        });
        assert.equal(result.canPublish, false, type);
        assert.equal(result.items.find((item) => item.key === "inline_image_alt_text")?.passed, false);
      }
    }

    const complete = evaluatePublishChecklist({
      ...baseValidArticle,
      contentJson: {
        type: "doc",
        content: [
          { type: "image", attrs: { alt: "كتب على طاولة" } },
          { type: "editorialImage", attrs: { alt: "رفوف مكتبة" } },
        ],
      },
    });
    assert.equal(complete.canPublish, true);
  });

  it("enforces investigation requirements: verified source AND question or methodology", () => {
    const missingBoth = evaluatePublishChecklist({
      ...baseValidArticle,
      type: "investigation",
      typeData: {},
      sources: [],
    });
    assert.equal(missingBoth.canPublish, false);

    const missingMethodology = evaluatePublishChecklist({
      ...baseValidArticle,
      type: "investigation",
      typeData: {},
      sources: [{ title: "وثيقة داخلية مسجلة" }],
    });
    assert.equal(missingMethodology.canPublish, false);
    assert.equal(
      missingMethodology.items.find((i) => i.key === "type_requirements")?.passed,
      false
    );

    const validInvestigation = evaluatePublishChecklist({
      ...baseValidArticle,
      type: "investigation",
      typeData: { question: "كيف تدفع الإشعارات المراهقين للعودة المتكررة؟" },
      sources: [{ title: "تقرير منظمة الصحة العالمية حول النوم الرقمي" }],
    });
    assert.equal(validInvestigation.canPublish, true);
  });

  it("enforces interview requirements: guest_name AND guest_role", () => {
    const missingGuest = evaluatePublishChecklist({
      ...baseValidArticle,
      type: "interview",
      typeData: { guest_name: "د. ليلى السعيد", guest_role: "" },
    });
    assert.equal(missingGuest.canPublish, false);
    assert.equal(
      missingGuest.items.find((i) => i.key === "type_requirements")?.passed,
      false
    );

    const validInterview = evaluatePublishChecklist({
      ...baseValidArticle,
      type: "interview",
      typeData: {
        guest_name: "د. ليلى السعيد",
        guest_role: "أستاذة علم النفس الإدراكي",
      },
    });
    assert.equal(validInterview.canPublish, true);
  });

  it("enforces data_report requirements: data_source AND at least one source entry", () => {
    const missingDataSource = evaluatePublishChecklist({
      ...baseValidArticle,
      type: "data_report",
      typeData: { data_source: "" },
      sources: [{ title: "بيانات المسح السنوي" }],
    });
    assert.equal(missingDataSource.canPublish, false);

    const missingSourcesList = evaluatePublishChecklist({
      ...baseValidArticle,
      type: "data_report",
      typeData: { data_source: "الجهاز المركزي للإحصاء" },
      sources: [],
    });
    assert.equal(missingSourcesList.canPublish, false);

    const validReport = evaluatePublishChecklist({
      ...baseValidArticle,
      type: "data_report",
      typeData: { data_source: "الجهاز المركزي للإحصاء" },
      sources: [{ title: "تقرير مؤشرات الاستخدام الرقمي" }],
    });
    assert.equal(validReport.canPublish, true);
  });

  it("enforces news requirements: source_name OR at least one source entry", () => {
    const missingNewsSource = evaluatePublishChecklist({
      ...baseValidArticle,
      type: "news",
      typeData: { source_name: "" },
      sources: [],
    });
    assert.equal(missingNewsSource.canPublish, false);

    const withTypeDataSource = evaluatePublishChecklist({
      ...baseValidArticle,
      type: "news",
      typeData: { source_name: "وكالة الأنباء الرسمية" },
      sources: [],
    });
    assert.equal(withTypeDataSource.canPublish, true);

    const withSourcesBox = evaluatePublishChecklist({
      ...baseValidArticle,
      type: "news",
      typeData: {},
      sources: [{ title: "بيان وزارة التعليم" }],
    });
    assert.equal(withSourcesBox.canPublish, true);
  });

  it("blocks articles containing pullStatBlock or dataChartBlock unless sources exist and every block has sourceName", () => {
    const chartWithoutSource = evaluatePublishChecklist({
      ...baseValidArticle,
      contentJson: {
        type: "doc",
        content: [
          {
            type: "dataChartBlock",
            attrs: {
              title: "ساعات الاستخدام",
              chartType: "bar",
              unit: "ساعة",
              sourceName: "",
              rows: [{ label: "2024", value: 4 }],
            },
          },
        ],
      },
      sources: [{ title: "مسح ميداني" }],
    });
    assert.equal(chartWithoutSource.canPublish, false);

    const chartValid = evaluatePublishChecklist({
      ...baseValidArticle,
      contentJson: {
        type: "doc",
        content: [
          {
            type: "dataChartBlock",
            attrs: {
              title: "ساعات الاستخدام",
              chartType: "bar",
              unit: "ساعة",
              sourceName: "مركز الأبحاث الرقمية",
              rows: [{ label: "2024", value: 4 }],
            },
          },
        ],
      },
      sources: [{ title: "دراسة الاتزان الرقمي" }],
    });
    assert.equal(chartValid.canPublish, true);
  });

  it("keeps advisory editorial signals non-blocking when required items pass", () => {
    const res = evaluatePublishChecklist({
      ...baseValidArticle,
      factsReviewed: false,
      hasAuthor: false,
    });
    assert.equal(res.canPublish, true);
    const facts = res.items.find((i) => i.key === "facts_reviewed");
    assert.equal(facts?.required, false);
    assert.equal(facts?.passed, false);
  });
});
