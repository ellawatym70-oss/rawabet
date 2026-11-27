export type NumeralStyle = "arabic_indic" | "western";

export type JournalisticSectionType =
  | "news"
  | "investigation"
  | "article"
  | "story"
  | "interview"
  | "data_report";

export type PublicSectionUrlSlug =
  | "news"
  | "investigations"
  | "articles"
  | "stories"
  | "interviews"
  | "data-reports";

export interface PublicSectionDescriptor {
  type: JournalisticSectionType;
  urlSlug: PublicSectionUrlSlug;
  href: `/sections/${PublicSectionUrlSlug}`;
  label: string;
  heading: string;
  description: string;
  isFixed: boolean;
}

export const PUBLIC_SECTIONS: readonly PublicSectionDescriptor[] = [
  {
    type: "news",
    urlSlug: "news",
    href: "/sections/news",
    label: "أخبار",
    heading: "الأخبار والمتابعات",
    description:
      "رصد آني دقيق للمستجدات البحثية والتنظيمية والتحولات التقنية المرتبطة بعالم الشاشات والانتباه.",
    isFixed: true,
  },
  {
    type: "investigation",
    urlSlug: "investigations",
    href: "/sections/investigations",
    label: "تحقيقات",
    heading: "التحقيقات الاستقصائية",
    description:
      "تقصٍّ ميداني وتوثيقي طويل المدى يكشف آليات هندسة الانتباه وأثرها على الأفراد والمؤسسات.",
    isFixed: true,
  },
  {
    type: "article",
    urlSlug: "articles",
    href: "/sections/articles",
    label: "مقالات",
    heading: "المقالات والتحليلات",
    description:
      "قراءات تحليلية ونقدية ومراجعات معرفية في ثقافة الرقمية والاتزان البشري.",
    isFixed: true,
  },
  {
    type: "story",
    urlSlug: "stories",
    href: "/sections/stories",
    label: "قصص",
    heading: "القصص والتجارب",
    description:
      "حكايات إنسانية ويوميات معايشة توثق تحول العلاقة اليومية مع الشاشات والروابط الواقعية.",
    isFixed: false,
  },
  {
    type: "interview",
    urlSlug: "interviews",
    href: "/sections/interviews",
    label: "حوارات",
    heading: "الحوارات",
    description:
      "لقاءات معمّقة بصيغة سؤال وجواب مع باحثين ومختصين وأصحاب تجارب وشهادات.",
    isFixed: false,
  },
  {
    type: "data_report",
    urlSlug: "data-reports",
    href: "/sections/data-reports",
    label: "بيانات",
    heading: "تقارير البيانات",
    description:
      "صحافة بيانات مقروءة بصرياً ومرفقة بجداول وصول واضحة ومنهجية قياس منشورة.",
    isFixed: false,
  },
] as const;

export const FIXED_NAV_SECTIONS: readonly PublicSectionDescriptor[] =
  PUBLIC_SECTIONS.filter((s) => s.isFixed);

export const DYNAMIC_NAV_SECTIONS: readonly PublicSectionDescriptor[] =
  PUBLIC_SECTIONS.filter((s) => !s.isFixed);

export function getSectionByUrlSlug(
  slug: string
): PublicSectionDescriptor | null {
  return PUBLIC_SECTIONS.find((s) => s.urlSlug === slug) ?? null;
}

export function getSectionByType(
  type: JournalisticSectionType
): PublicSectionDescriptor {
  return (
    PUBLIC_SECTIONS.find((s) => s.type === type) ?? PUBLIC_SECTIONS[2]
  );
}

export function getSectionUrlByType(type: JournalisticSectionType): string {
  return getSectionByType(type).href;
}

export interface PublicNavCounts {
  story: number;
  interview: number;
  data_report: number;
  collections: number;
}

export interface PublicNavItem {
  key: string;
  label: string;
  href: string;
  kind: "home" | "fixed" | "dynamic";
}

export interface BuiltPublicNavigation {
  primaryItems: PublicNavItem[];
  overflowItems: PublicNavItem[];
}

const MAX_INLINE_DYNAMIC_NAV_ITEMS = 2;

/**
 * Builds canonical Fixed + Dynamic header navigation:
 * - Always keeps 4 fixed links (الرئيسية · أخبار · تحقيقات · مقالات).
 * - Appends active dynamic sections (count >= 1) in canonical order:
 *   قصص -> حوارات -> بيانات -> ملفات خاصة.
 * - Moves dynamic items beyond the first 2 into overflowItems for calm header balance.
 */
export function buildPublicNavigation(
  activeCounts: PublicNavCounts
): BuiltPublicNavigation {
  const fixedItems: PublicNavItem[] = [
    { key: "home", label: "الرئيسية", href: "/", kind: "home" },
    ...FIXED_NAV_SECTIONS.map((sec) => ({
      key: sec.urlSlug,
      label: sec.label,
      href: sec.href,
      kind: "fixed" as const,
    })),
  ];

  const dynamicCandidates: PublicNavItem[] = [];

  if (activeCounts.story >= 1) {
    const s = getSectionByType("story");
    dynamicCandidates.push({
      key: s.urlSlug,
      label: s.label,
      href: s.href,
      kind: "dynamic",
    });
  }

  if (activeCounts.interview >= 1) {
    const s = getSectionByType("interview");
    dynamicCandidates.push({
      key: s.urlSlug,
      label: s.label,
      href: s.href,
      kind: "dynamic",
    });
  }

  if (activeCounts.data_report >= 1) {
    const s = getSectionByType("data_report");
    dynamicCandidates.push({
      key: s.urlSlug,
      label: s.label,
      href: s.href,
      kind: "dynamic",
    });
  }

  if (activeCounts.collections >= 1) {
    dynamicCandidates.push({
      key: "collections",
      label: "ملفات خاصة",
      href: "/collections",
      kind: "dynamic",
    });
  }

  const inlineDynamic = dynamicCandidates.slice(
    0,
    MAX_INLINE_DYNAMIC_NAV_ITEMS
  );
  const overflowItems = dynamicCandidates.slice(MAX_INLINE_DYNAMIC_NAV_ITEMS);

  return {
    primaryItems: [...fixedItems, ...inlineDynamic],
    overflowItems,
  };
}

const ARABIC_INDIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

export function toArabicIndicDigits(text: string): string {
  return text.replace(/[0-9]/g, (d) => ARABIC_INDIC_DIGITS[Number(d)] ?? d);
}

export function toWesternDigits(text: string): string {
  return text.replace(/[\u0660-\u0669]/g, (d) =>
    String(d.charCodeAt(0) - 0x0660)
  );
}

export function formatEditorialNumber(
  value: number | string,
  style: NumeralStyle = "arabic_indic"
): string {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "";
    const locale = style === "western" ? "ar-EG-u-nu-latn" : "ar-EG";
    return new Intl.NumberFormat(locale).format(value);
  }
  return style === "western"
    ? toWesternDigits(value)
    : toArabicIndicDigits(value);
}

export function formatArabicDate(
  isoDate: string | null | undefined,
  style: NumeralStyle = "arabic_indic"
): string {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  const locale = style === "western" ? "ar-EG-u-nu-latn" : "ar-EG";
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

export function formatReadingTime(
  minutes: number,
  style: NumeralStyle = "arabic_indic"
): string {
  const safe = Math.max(1, Math.round(minutes));
  if (safe === 1) {
    return "دقيقة واحدة للقراءة";
  }
  if (safe === 2) {
    return "دقيقتان للقراءة";
  }
  const num = formatEditorialNumber(safe, style);
  if (safe <= 10) {
    return `${num} دقائق قراءة`;
  }
  return `${num} دقيقة قراءة`;
}
