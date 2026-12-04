export type GateArticleType =
  | "news"
  | "article"
  | "investigation"
  | "interview"
  | "story"
  | "data_report";

export interface GateTypeDataLike {
  source_name?: unknown;
  question?: unknown;
  methodology?: unknown;
  guest_name?: unknown;
  guest_role?: unknown;
  data_source?: unknown;
}

export interface PublishChecklistInput {
  title: string;
  excerpt: string;
  type: GateArticleType;
  contentText: string;
  contentJson: unknown;
  coverMediaId: string | null;
  coverAltText?: string | null;
  typeData?: GateTypeDataLike | null;
  sources: ReadonlyArray<{
    title: string;
    url?: string | null;
  }>;
  factsReviewed: boolean;
  hasAuthor: boolean;
}

export type ChecklistKey =
  | "title_and_excerpt"
  | "type_selected"
  | "body_content"
  | "cover_alt_text"
  | "inline_image_alt_text"
  | "type_requirements"
  | "source_attribution"
  | "facts_reviewed"
  | "author_attribution"
  | "mobile_preview";

export interface ChecklistItem {
  key: ChecklistKey;
  label: string;
  passed: boolean;
  required: boolean;
  hint?: string;
}

export interface PublishChecklistResult {
  canPublish: boolean;
  items: ChecklistItem[];
}

const VALID_ARTICLE_TYPES = new Set<GateArticleType>([
  "news",
  "article",
  "investigation",
  "interview",
  "story",
  "data_report",
]);

interface SourceAttributedNodeAttrs {
  nodeType: string;
  sourceName?: unknown;
}

function hasText(val: unknown): boolean {
  return typeof val === "string" && val.trim().length > 0;
}

function allInlineImagesHaveAlt(node: unknown): boolean {
  if (!node || typeof node !== "object") return true;
  const candidate = node as {
    type?: unknown;
    attrs?: { alt?: unknown } | null;
    content?: unknown;
  };

  if (
    (candidate.type === "image" || candidate.type === "editorialImage") &&
    !hasText(candidate.attrs?.alt)
  ) {
    return false;
  }

  return !Array.isArray(candidate.content) ||
    candidate.content.every(allInlineImagesHaveAlt);
}

export function evaluateImageAltChecklist(
  input: Pick<PublishChecklistInput, "contentJson" | "coverMediaId" | "coverAltText">
): ChecklistItem[] {
  const coverAltValid = !input.coverMediaId || hasText(input.coverAltText);

  return [
    {
      key: "cover_alt_text",
      label: "الوصف البديل لصورة الغلاف (عند وجود غلاف)",
      passed: coverAltValid,
      required: true,
      hint: coverAltValid ? undefined : "أضف وصفاً بديلاً لصورة الغلاف.",
    },
    evaluateInlineImageAlt(input.contentJson),
  ];
}

export function evaluateInlineImageAlt(contentJson: unknown): ChecklistItem {
  const passed = allInlineImagesHaveAlt(contentJson);
  return {
    key: "inline_image_alt_text",
    label: "الوصف البديل لكل صورة داخل المتن",
    passed,
    required: true,
    hint: passed ? undefined : "أضف وصفاً بديلاً لكل صورة داخل متن المادة.",
  };
}

function collectAttributedNodes(
  node: unknown,
  out: SourceAttributedNodeAttrs[]
): void {
  if (!node || typeof node !== "object") return;
  const candidate = node as {
    type?: unknown;
    attrs?: unknown;
    content?: unknown[];
  };

  if (
    candidate.type === "pullStatBlock" ||
    candidate.type === "dataChartBlock"
  ) {
    const attrs =
      candidate.attrs && typeof candidate.attrs === "object"
        ? (candidate.attrs as { sourceName?: unknown })
        : {};
    out.push({ nodeType: candidate.type, sourceName: attrs.sourceName });
  }

  if (Array.isArray(candidate.content)) {
    for (const child of candidate.content) {
      collectAttributedNodes(child, out);
    }
  }
}

function evaluateTypeRequirements(
  type: GateArticleType,
  typeData: GateTypeDataLike | null | undefined,
  validSourcesCount: number
): { passed: boolean; required: boolean; label: string; hint?: string } {
  const td = typeData ?? {};

  switch (type) {
    case "investigation": {
      const ok = hasText(td.question) || hasText(td.methodology);
      return {
        label: "متطلبات التحقيق (سؤال التحقيق أو المنهجية)",
        passed: ok,
        required: true,
        hint: ok
          ? undefined
          : "أدخل «سؤال التحقيق» أو وصف «المنهجية» في خصائص القسم.",
      };
    }
    case "interview": {
      const ok = hasText(td.guest_name) && hasText(td.guest_role);
      return {
        label: "متطلبات الحوار (اسم الضيف وصفته)",
        passed: ok,
        required: true,
        hint: ok
          ? undefined
          : "أدخل اسم الضيف وصفته التعريفية في حقول الحوار.",
      };
    }
    case "data_report": {
      const ok = hasText(td.data_source);
      return {
        label: "متطلبات تقرير البيانات (مصدر البيانات الرئيس)",
        passed: ok,
        required: true,
        hint: ok
          ? undefined
          : "حدّد الجهة المصدرية للبيانات في حقول تقرير البيانات.",
      };
    }
    case "news": {
      const ok = hasText(td.source_name) || validSourcesCount >= 1;
      return {
        label: "مصدر الخبر (المصدر المباشر أو قائمة المصادر)",
        passed: ok,
        required: true,
        hint: ok
          ? undefined
          : "أضف اسم مصدر الخبر في البيانات التحريرية أو مصدراً في صندوق المصادر.",
      };
    }
    default:
      return {
        label: "استيفاء بنية القسم المختار",
        passed: true,
        required: false,
      };
  }
}

/**
 * Type-Aware Pre-Publish Quality Gate:
 * - Removes mandatory internal axes (`الأسباب/المخاطر/الحلول`).
 * - Enforces format-specific requirements for investigation, interview, data_report, and news.
 * - Requires alt text for cover and inline images, and strict attribution
 *   for pullStatBlock / dataChartBlock blocks and investigative/data pieces.
 */
export function evaluatePublishChecklist(
  input: PublishChecklistInput
): PublishChecklistResult {
  const titleLen = input.title.trim().length;
  const excerptLen = input.excerpt.trim().length;
  const hasValidTitleAndExcerpt = titleLen >= 5 && excerptLen >= 15;

  const hasValidType = VALID_ARTICLE_TYPES.has(input.type);
  const hasEnoughBody = input.contentText.trim().length >= 30;

  const attributedNodes: SourceAttributedNodeAttrs[] = [];
  collectAttributedNodes(input.contentJson, attributedNodes);

  const validSourcesCount = input.sources.filter(
    (s) => s.title.trim().length > 0
  ).length;

  const typeReqs = evaluateTypeRequirements(
    input.type,
    input.typeData,
    validSourcesCount
  );

  const newsHasDirectSource =
    input.type === "news" && hasText(input.typeData?.source_name);

  const requiresSourcesBox =
    input.type === "investigation" ||
    input.type === "data_report" ||
    attributedNodes.length > 0;

  const allNodesHaveSourceName = attributedNodes.every((node) =>
    hasText(node.sourceName)
  );

  const sourceAttributionPassed = requiresSourcesBox
    ? validSourcesCount >= 1 && allNodesHaveSourceName
    : validSourcesCount >= 1 || newsHasDirectSource;

  const sourceHint = !requiresSourcesBox
    ? sourceAttributionPassed
      ? undefined
      : "إضافة مصدر موثوق تعزّز مصداقية المادة."
    : !allNodesHaveSourceName
      ? "كل كتلة رقم أو رسم بياني داخل المتن تتطلب اسم مصدر موثّق."
      : validSourcesCount < 1
        ? "التحقيقات وتقارير البيانات والأرقام/الرسوم الموثقة تتطلب مصدراً واحداً على الأقل في صندوق المصادر."
        : undefined;

  const items: ChecklistItem[] = [
    {
      key: "title_and_excerpt",
      label: "عنوان واضح وملخص غير مضلل",
      passed: hasValidTitleAndExcerpt,
      required: true,
      hint: hasValidTitleAndExcerpt
        ? undefined
        : "أدخل عنواناً لا يقل عن 5 أحرف وملخصاً واضحاً لا يقل عن 15 حرفاً.",
    },
    {
      key: "type_selected",
      label: "تحديد القسم والنوع الصحفي",
      passed: hasValidType,
      required: true,
      hint: hasValidType ? undefined : "حدد القسم الصحفي للمادة.",
    },
    {
      key: "body_content",
      label: "اكتمال متن المادة التحريري",
      passed: hasEnoughBody,
      required: true,
      hint: hasEnoughBody
        ? undefined
        : "يجب أن يحتوي متن المادة على محتوى تحريري مكتمل (30 حرفاً على الأقل).",
    },
    ...evaluateImageAltChecklist(input),
    {
      key: "type_requirements",
      label: typeReqs.label,
      passed: typeReqs.passed,
      required: typeReqs.required,
      hint: typeReqs.hint,
    },
    {
      key: "source_attribution",
      label: "إسناد الأرقام والدراسات إلى مصادر موثقة",
      passed: sourceAttributionPassed,
      required: requiresSourcesBox,
      hint: sourceHint,
    },
    {
      key: "facts_reviewed",
      label: "اعتماد المراجعة اللغوية وتدقيق الحقائق",
      passed: input.factsReviewed,
      required: false,
      hint: input.factsReviewed
        ? undefined
        : "اعتماد تدقيق الحقائق من المحرر أو المدقق يعزز الثقة التحريرية.",
    },
    {
      key: "author_attribution",
      label: "توثيق نسب المادة لكاتب أو فريق تحرير",
      passed: input.hasAuthor,
      required: false,
      hint: input.hasAuthor ? undefined : "تحقق من ربط المادة بكاتب أساسي.",
    },
    {
      key: "mobile_preview",
      label: "تنبيه معاينة المادة على شاشة الهاتف (390px)",
      passed: true,
      required: false,
      hint: "استخدم تبويب «معاينة» واختر عرض الهاتف قبل النشر النهائي.",
    },
  ];

  const canPublish = items.every((item) => !item.required || item.passed);
  return { canPublish, items };
}
