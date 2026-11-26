export type GateArticleType =
  | "news"
  | "article"
  | "investigation"
  | "interview"
  | "story"
  | "data_report";

export interface PublishChecklistInput {
  title: string;
  excerpt: string;
  type: GateArticleType;
  axisIds: readonly string[];
  contentText: string;
  contentJson: unknown;
  coverMediaId: string | null;
  coverAltText?: string | null;
  sources: ReadonlyArray<{
    title: string;
    url?: string | null;
  }>;
  factsReviewed: boolean;
  hasAuthor: boolean;
}

export type ChecklistKey =
  | "title_and_excerpt"
  | "type_and_axis"
  | "body_content"
  | "cover_alt_text"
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

interface PullStatCandidate {
  sourceName?: unknown;
}

function collectPullStatNodes(node: unknown, out: PullStatCandidate[]): void {
  if (!node || typeof node !== "object") return;
  const candidate = node as {
    type?: unknown;
    attrs?: unknown;
    content?: unknown[];
  };

  if (candidate.type === "pullStatBlock") {
    const attrs =
      candidate.attrs && typeof candidate.attrs === "object"
        ? (candidate.attrs as PullStatCandidate)
        : {};
    out.push(attrs);
  }

  if (Array.isArray(candidate.content)) {
    for (const child of candidate.content) {
      collectPullStatNodes(child, out);
    }
  }
}

/**
 * Pure deterministic Pre-Publish Quality Gate matching rawabet_prd.md §7.5.
 * Ensures editorial completeness, conditional Alt Text on covers, and strict
 * source attribution for investigations, data reports, and pullStat blocks.
 */
export function evaluatePublishChecklist(
  input: PublishChecklistInput
): PublishChecklistResult {
  const titleLen = input.title.trim().length;
  const excerptLen = input.excerpt.trim().length;
  const hasValidTitleAndExcerpt = titleLen >= 5 && excerptLen >= 15;

  const hasValidTypeAndAxis =
    VALID_ARTICLE_TYPES.has(input.type) && input.axisIds.length >= 1;

  const hasEnoughBody = input.contentText.trim().length >= 30;

  const hasCover = Boolean(input.coverMediaId);
  const coverAltValid = !hasCover
    ? true
    : Boolean(input.coverAltText && input.coverAltText.trim().length > 0);

  const pullStatNodes: PullStatCandidate[] = [];
  collectPullStatNodes(input.contentJson, pullStatNodes);

  const validSourcesCount = input.sources.filter(
    (s) => s.title.trim().length > 0
  ).length;

  const requiresSourceAttribution =
    input.type === "investigation" ||
    input.type === "data_report" ||
    pullStatNodes.length > 0;

  const allPullStatsAttributed = pullStatNodes.every(
    (node) =>
      typeof node.sourceName === "string" && node.sourceName.trim().length > 0
  );

  const sourceAttributionPassed = requiresSourceAttribution
    ? validSourcesCount >= 1 && allPullStatsAttributed
    : validSourcesCount >= 1;

  const sourceHint = !requiresSourceAttribution
    ? validSourcesCount >= 1
      ? undefined
      : "إضافة مصدر موثوق تعزّز مصداقية المادة."
    : !allPullStatsAttributed
      ? "كل كتلة رقم مهم داخل المتن تتطلب اسم مصدر موثّق."
      : validSourcesCount < 1
        ? "التحقيقات وتقارير البيانات والأرقام الموثقة تتطلب مصدراً واحداً على الأقل في صندوق المصادر."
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
      key: "type_and_axis",
      label: "تحديد نوع المادة ومحور واحد على الأقل",
      passed: hasValidTypeAndAxis,
      required: true,
      hint: hasValidTypeAndAxis
        ? undefined
        : "حدد نوع المادة واختر محوراً واحداً على الأقل من البيانات التحريرية.",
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
    {
      key: "cover_alt_text",
      label: "الوصف البديل لصورة الغلاف (عند وجود غلاف)",
      passed: coverAltValid,
      required: true,
      hint: !hasCover
        ? "مادة نصية بلا صورة غلاف — مقبول تحريرياً."
        : coverAltValid
          ? undefined
          : "صورة الغلاف المختارة تفتقر إلى وصف بديل (Alt Text).",
    },
    {
      key: "source_attribution",
      label: "إسناد الأرقام والدراسات إلى مصادر موثقة",
      passed: sourceAttributionPassed,
      required: requiresSourceAttribution,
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
