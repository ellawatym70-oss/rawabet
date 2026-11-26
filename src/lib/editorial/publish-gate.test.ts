import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluatePublishChecklist } from "./publish-gate.ts";

describe("Pre-Publish Quality Gate (evaluatePublishChecklist)", () => {
  const baseValidArticle = {
    title: "كيف يؤثر التصميم الإدماني على نوم المراهقين؟",
    excerpt:
      "قراءة موثقة في آليات الإشعارات والتمرير اللانهائي وتأثيرها على جودة النوم والانتباه.",
    type: "article" as const,
    axisIds: ["axis-risks"],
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
    sources: [],
    factsReviewed: true,
    hasAuthor: true,
  };

  it("allows publishing a valid text-only article that intentionally omits a cover image", () => {
    const res = evaluatePublishChecklist(baseValidArticle);
    assert.equal(res.canPublish, true);
    const coverItem = res.items.find((i) => i.key === "cover_alt_text");
    assert.equal(coverItem?.passed, true);
  });

  it("blocks publishing when title, excerpt, axis, or body length is missing or too short", () => {
    const res = evaluatePublishChecklist({
      ...baseValidArticle,
      title: "قصير",
      excerpt: "مقتضب",
      axisIds: [],
      contentText: "نص قصير جداً",
    });

    assert.equal(res.canPublish, false);
    assert.equal(
      res.items.find((i) => i.key === "title_and_excerpt")?.passed,
      false
    );
    assert.equal(
      res.items.find((i) => i.key === "type_and_axis")?.passed,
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

  it("blocks investigations and data reports without at least one verified source", () => {
    const investigationNoSource = evaluatePublishChecklist({
      ...baseValidArticle,
      type: "investigation",
      sources: [],
    });
    assert.equal(investigationNoSource.canPublish, false);
    assert.equal(
      investigationNoSource.items.find((i) => i.key === "source_attribution")
        ?.passed,
      false
    );

    const dataReportNoSource = evaluatePublishChecklist({
      ...baseValidArticle,
      type: "data_report",
      sources: [{ title: "   " }],
    });
    assert.equal(dataReportNoSource.canPublish, false);

    const investigationWithSource = evaluatePublishChecklist({
      ...baseValidArticle,
      type: "investigation",
      sources: [{ title: "تقرير منظمة الصحة العالمية حول النوم الرقمي" }],
    });
    assert.equal(investigationWithSource.canPublish, true);
  });

  it("blocks articles containing a pullStatBlock unless sources exist and every stat has sourceName", () => {
    const statWithoutSourceName = evaluatePublishChecklist({
      ...baseValidArticle,
      contentJson: {
        type: "doc",
        content: [
          {
            type: "pullStatBlock",
            attrs: { value: "74%", label: "تحسن التركيز", sourceName: "" },
          },
        ],
      },
      sources: [{ title: "دراسة جامعية" }],
    });
    assert.equal(statWithoutSourceName.canPublish, false);

    const statWithoutSourcesBox = evaluatePublishChecklist({
      ...baseValidArticle,
      contentJson: {
        type: "doc",
        content: [
          {
            type: "pullStatBlock",
            attrs: {
              value: "74%",
              label: "تحسن التركيز",
              sourceName: "جامعة القاهرة",
            },
          },
        ],
      },
      sources: [],
    });
    assert.equal(statWithoutSourcesBox.canPublish, false);

    const statValid = evaluatePublishChecklist({
      ...baseValidArticle,
      contentJson: {
        type: "doc",
        content: [
          {
            type: "pullStatBlock",
            attrs: {
              value: "74%",
              label: "تحسن التركيز",
              sourceName: "جامعة القاهرة",
            },
          },
        ],
      },
      sources: [{ title: "دراسة الاتزان الرقمي" }],
    });
    assert.equal(statValid.canPublish, true);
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
