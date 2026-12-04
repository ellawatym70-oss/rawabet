import type { Database, Json } from "@/types/database";
import {
  calculateReadingTimeMinutes,
  extractPlainTextFromTipTap,
} from "./helpers.ts";
import type { ArticleSourceInput, ArticleTypeData } from "@/lib/editorial/types";

type ArticleType = Database["public"]["Enums"]["article_type"];

export interface DemoArticleBlueprint {
  slug: string;
  type: ArticleType;
  kicker: string;
  title: string;
  subtitle: string;
  excerpt: string;
  demoCoverFile: string;
  demoCoverAlt: string;
  demoCoverCaption: string;
  demoCoverCredit: string;
  demoCoverSourceUrl: string;
  type_data: ArticleTypeData;
  content_json: Record<string, unknown>;
  sources: Omit<ArticleSourceInput, "id">[];
  preferredAngleSlug?: string;
}

function paragraphNode(text: string): Record<string, unknown> {
  return {
    type: "paragraph",
    content: [{ type: "text", text }],
  };
}

function headingNode(level: 2 | 3, text: string): Record<string, unknown> {
  return {
    type: "heading",
    attrs: { level },
    content: [{ type: "text", text }],
  };
}

const esafetyFaq = "https://www.esafety.gov.au/about-us/industry-regulation/social-media-age-restrictions/faqs";
const pewMentalHealth = "https://www.pewresearch.org/internet/2025/04/22/teens-social-media-and-mental-health/";
const pewPlatforms = "https://www.pewresearch.org/internet/2026/04/15/teens-experiences-on-tiktok-instagram-and-snapchat/";
const unescoSchoolPhones = "https://www.unesco.org/gem-report/en/articles/how-many-countries-have-phone-bans-school";
const whoHbscReport = "https://www.who.int/europe/publications/i/item/9789289061322";

function document(...content: Record<string, unknown>[]) {
  return { type: "doc", content };
}

export const DEMO_ARTICLE_BLUEPRINTS: DemoArticleBlueprint[] = [
  {
    slug: "demo-sourced-australia-age-restrictions",
    type: "news",
    kicker: "سياسات المنصات",
    title: "أستراليا تُلزم منصات تواصل بتقييد حسابات من هم دون السادسة عشرة",
    subtitle: "بدأ سريان الالتزام على المنصات المشمولة في 10 ديسمبر 2025.",
    excerpt: "ينقل القانون مسؤولية منع فتح الحسابات أو الاحتفاظ بها إلى المنصات المشمولة. وتوضح الجهة المنظمة ما يترتب على ذلك للأسر.",
    demoCoverFile: "cover-news.png",
    demoCoverAlt: "يدان تمسكان بهاتف أمام شاشة حاسوب",
    demoCoverCaption: "صورة توضيحية لاستخدام هاتف ذكي",
    demoCoverCredit: "Darlene Alderson / Pexels",
    demoCoverSourceUrl: "https://www.pexels.com/photo/close-up-shot-of-a-person-using-a-smartphone-7971548/",
    type_data: { source_name: "مفوضية السلامة الإلكترونية الأسترالية", location: "أستراليا" },
    content_json: document(
      paragraphNode("منذ 10 ديسمبر 2025، أصبح على المنصات المشمولة بقواعد الحد الأدنى لسن استخدام وسائل التواصل في أستراليا اتخاذ خطوات معقولة لمنع من هم دون السادسة عشرة من فتح حسابات أو الاحتفاظ بها."),
      headingNode(2, "من يتحمل مسؤولية التنفيذ؟"),
      paragraphNode("تقع المسؤولية على المنصات. وتوضح مفوضية السلامة الإلكترونية أن الأسر ومن هم دون السن المحددة لا يتعرضون لغرامات بموجب هذه القواعد. ويتعلق الالتزام بالحسابات على الخدمات المشمولة، لذلك تحيل الجهة المنظمة الأسر إلى معلوماتها عن نطاق التطبيق."),
      headingNode(2, "ماذا يحدث للحساب الموجود؟"),
      paragraphNode("قد تعطل المنصة الحساب أو تزيله إذا تبين لها أن صاحبه دون السن المطلوبة. وتقول المفوضية إن على المنصات إيضاح ما سيحدث وإتاحة فرصة لتنزيل البيانات، مع توفير مسار للمراجعة عند التقييد بالخطأ.")
    ),
    sources: [
      {
        kind: "document",
        title: "بدء تطبيق الحد الأدنى لسن استخدام منصات التواصل في أستراليا",
        publisher: "eSafety Commissioner",
        url: "https://www.esafety.gov.au/newsroom/media-releases/australia-makes-history-with-the-social-media-minimum-age",
        published_date: "2025-12-10",
        note: "إعلان الجهة التنظيمية بدء التطبيق.",
        sort_order: 0,
      },
      {
        kind: "document",
        title: "القيود العمرية على وسائل التواصل ودليل الأسرة",
        publisher: "eSafety Commissioner",
        url: "https://www.esafety.gov.au/parents/social-media-age-restrictions",
        published_date: null,
        note: "شرح نطاق الالتزام وما يمكن أن يتغير على الحسابات القائمة.",
        sort_order: 1,
      },
    ],
  },
  {
    slug: "demo-sourced-unesco-school-phone-bans",
    type: "investigation",
    kicker: "التعليم الرقمي",
    title: "حين تحظر المدرسة الهاتف: ماذا تحصي أرقام اليونسكو؟",
    subtitle: "مراجعة وثائقية ترصد انتشار القيود وتفصل بين اعتماد السياسة وقياس أثرها.",
    excerpt: "أحصى رصد اليونسكو قيوداً وطنية في 114 نظاماً تعليمياً. فحصنا ما يصفه هذا الرقم وما يحتاج إلى أدلة إضافية.",
    demoCoverFile: "cover-investigation.png",
    demoCoverAlt: "مقاعد خالية بجوار نوافذ فصل دراسي",
    demoCoverCaption: "فصل دراسي في إسطنبول، صورة توضيحية",
    demoCoverCredit: "Yeşim Çolak / Pexels",
    demoCoverSourceUrl: "https://www.pexels.com/photo/empty-classroom-with-large-windows-and-desks-35656174/",
    type_data: {
      question: "ماذا يقيس عدّ الأنظمة التعليمية التي تقيد الهواتف في المدارس؟",
      methodology: "مراجعة وثائقية لتحديثين منشورين من فريق التقرير العالمي لرصد التعليم، مع تثبيت تاريخ كل رقم والتمييز بين وجود سياسة وأثرها في التعلم.",
    },
    content_json: document(
      paragraphNode("في تحديث سبتمبر 2026، أحصى فريق التقرير العالمي لرصد التعليم 114 نظاماً تعليمياً لديها حظر وطني للهواتف المحمولة في المدارس، أي 58% بحسب الرصد. وكان تحديث سابق من الفريق قد أحصى 79 نظاماً بنهاية 2024."),
      { type: "chapterBreak", attrs: { title: "ما الذي يدخل في العد؟", subtitle: "من الوثيقة إلى الفصل الدراسي" } },
      paragraphNode("يرصد الفريق القوانين والسياسات. قد تتفق مدرستان على منع الهاتف أثناء الدرس، بينما تختلفان في ما تسمحان به خارج الفصل أو في الاستثناءات. لهذا تفيد قراءة النص المحلي في فهم ما سيتغير فعلياً على الطالب."),
      headingNode(2, "كيف نقيس الأثر؟"),
      paragraphNode("عدّ السياسات يرسم خريطة لانتشارها. وقياس أثرها يحتاج إلى متابعة التنفيذ والنتائج داخل المدارس، مثل الانتباه في الفصل وإتاحة التقنية عند الحاجة التعليمية. ويشدد فريق التقرير على استمرار تعليم الطلبة كيفية التعامل مع البيئات الرقمية.")
    ),
    sources: [
      {
        kind: "data",
        title: "كم نظاماً تعليمياً يحظر الهواتف في المدارس؟",
        publisher: "UNESCO Global Education Monitoring Report",
        url: unescoSchoolPhones,
        published_date: "2026-09-18",
        note: "تاريخ آخر تحديث للصفحة. المصدر المباشر لرقمي 114 و58%.",
        sort_order: 0,
      },
      {
        kind: "document",
        title: "رصد سياسات الهواتف الذكية في المدارس حتى نهاية 2024",
        publisher: "UNESCO",
        url: "https://www.unesco.org/en/articles/smartphones-school-only-when-they-clearly-support-learning",
        published_date: "2025-01-24",
        note: "تاريخ آخر تحديث للصفحة. يوثق رقم 79 نظاماً تعليمياً.",
        sort_order: 1,
      },
    ],
  },
  {
    slug: "demo-sourced-pew-teen-social-media-views",
    type: "article",
    kicker: "قراءة في استطلاع",
    title: "كيف يرى المراهقون أثر المنصات على أنفسهم وأقرانهم؟",
    subtitle: "في استطلاع أمريكي، يتبدل الجواب عندما ينتقل السؤال من الجيل إلى التجربة الشخصية.",
    excerpt: "رأى 48% من المشاركين أثراً سلبياً غالباً على أقرانهم، وقال 14% الشيء نفسه عن أثر المنصات عليهم شخصياً.",
    demoCoverFile: "cover-article.png",
    demoCoverAlt: "يدان تتصفحان صوراً على هاتف قرب كوب قهوة",
    demoCoverCaption: "صورة توضيحية لتصفح الصور على هاتف",
    demoCoverCredit: "Edmond Dantès / Pexels",
    demoCoverSourceUrl: "https://www.pexels.com/photo/a-person-holding-a-smartphone-8067709/",
    type_data: { article_subtype: "analysis" },
    content_json: document(
      paragraphNode("سأل مركز بيو للأبحاث مراهقين أمريكيين بين الثالثة عشرة والسابعة عشرة عن أثر وسائل التواصل. وصف 48% أثرها على من هم في مثل سنهم بأنه سلبي في الغالب، فيما اختار 14% الوصف نفسه لأثرها عليهم شخصياً."),
      headingNode(2, "السؤال يحدد معنى الإجابة"),
      paragraphNode("الإجابة عن جيل كامل تعبر عن انطباع عام، والإجابة عن النفس تعبر عن تجربة يصفها صاحبها. وفي الاستطلاع نفسه قال 30% إن المنصات تساعد صداقاتهم، فيما قال 7% إنها تضرها."),
      paragraphNode("تتعايش هذه الأحكام لأن السؤال قد يتعلق بالصداقة أو النوم أو المزاج. وتصف الأرقام ما أفاد به المشاركون. ولتقدير أثر سببي نحتاج إلى تصميم بحثي يختبر عوامل أخرى قد تؤثر في النتيجة.")
    ),
    sources: [
      {
        kind: "study",
        title: "وسائل التواصل والصحة النفسية للمراهقين: ما يقوله المراهقون وأولياء أمورهم",
        publisher: "Pew Research Center",
        url: pewMentalHealth,
        published_date: "2025-04-22",
        note: "الاستطلاع الأصلي، بمقارنة السؤال عن الأقران والسؤال عن الأثر الشخصي.",
        sort_order: 0,
      },
    ],
  },
  {
    slug: "demo-sourced-australia-age-restrictions-qa",
    type: "interview",
    kicker: "سؤال وجواب",
    title: "ماذا تعني القيود العمرية الأسترالية للأسرة؟",
    subtitle: "دليل بصيغة سؤال وجواب يستند إلى إيضاحات الجهة التنظيمية.",
    excerpt: "من المسؤول عن تطبيق القيود؟ وهل تُفرض غرامة على الأسرة؟ إجابات مستندة إلى الأسئلة الشائعة الرسمية.",
    demoCoverFile: "cover-interview.png",
    demoCoverAlt: "شخص يمسك هاتفاً فوق طاولة خشبية",
    demoCoverCaption: "صورة توضيحية لهاتف على طاولة منزلية",
    demoCoverCredit: "VAZHNIK / Pexels",
    demoCoverSourceUrl: "https://www.pexels.com/photo/person-holding-mobile-phone-on-brown-wooden-table-7563459/",
    type_data: {},
    content_json: document(
      paragraphNode("هذه إجابات حررتها «روابط» استناداً إلى الأسئلة الشائعة المنشورة لدى مفوضية السلامة الإلكترونية الأسترالية."),
      {
        type: "qaBlock",
        attrs: {
          question: "من المسؤول عن تطبيق القيود؟",
          answer: "على المنصات المشمولة اتخاذ خطوات معقولة للتعامل مع حسابات المقيمين عادةً في أستراليا دون السادسة عشرة. وتوضح المفوضية أن الإجراء التنظيمي يخص المنصات المعنية.",
        },
      },
      {
        type: "qaBlock",
        attrs: {
          question: "هل تُفرض غرامة على الأسرة إذا احتفظ الابن بحسابه؟",
          answer: "تقول المفوضية إن القواعد لا تفرض غرامة على من هم دون السن المحددة أو على أسرهم. وتحذر من الرسائل التي تدّعي وجود غرامة وتطلب دفعها.",
        },
      },
      {
        type: "qaBlock",
        attrs: {
          question: "هل يقتصر التطبيق على المواطنين الأستراليين؟",
          answer: "المعيار الذي توضحه المفوضية هو الإقامة المعتادة في أستراليا. وتختلف أوضاع الزوار والمقيمين وفق ظروف الإقامة الفعلية.",
        },
      }
    ),
    sources: [
      {
        kind: "document",
        title: "الأسئلة الشائعة حول الحد الأدنى لسن الحسابات",
        publisher: "eSafety Commissioner",
        url: esafetyFaq,
        published_date: null,
        note: "إيضاحات المسؤولية والغرامات والإقامة المعتادة.",
        sort_order: 0,
      },
    ],
  },
  {
    slug: "demo-sourced-bedtime-screen-use-study",
    type: "story",
    kicker: "كيف جرى القياس",
    title: "من آخر نظرة إلى الشاشة حتى أول لحظة نوم",
    subtitle: "قصة دراسة تابعت استخدام الشاشات عند موعد النوم في نيوزيلندا.",
    excerpt: "تابع باحثون ليالي 79 مشاركاً. وحين فصلوا بين استخدام الشاشة قبل دخول السرير وبعده، ظهر فرق مهم.",
    demoCoverFile: "cover-story.png",
    demoCoverAlt: "وهج شاشة هاتف يضيء يدي شخص مستلق في الظلام",
    demoCoverCaption: "استخدام الهاتف في السرير، صورة توضيحية",
    demoCoverCredit: "SHVETS production / Pexels",
    demoCoverSourceUrl: "https://www.pexels.com/photo/a-woman-using-a-mobile-phone-while-on-lying-on-the-bed-8036934/",
    type_data: { story_format: "experiment", duration: "عدة ليالٍ لكل مشارك" },
    content_json: document(
      paragraphNode("بدأ التسجيل قبل موعد النوم بساعتين. وفي الدراسة التي قادها برادلي بروسنان في نيوزيلندا، وثّق الباحثون استخدام الشاشات بكاميرات واستخدموا أجهزة قياس الحركة لتقدير النوم. شمل التحليل 79 مشاركاً بين الحادية عشرة والرابعة عشرة."),
      headingNode(2, "قبل دخول السرير وبعده"),
      paragraphNode("قارن الفريق ليالي متكررة للشخص نفسه. وفي الساعتين السابقتين لدخول السرير لم يجد ارتباطاً واضحاً بين إجمالي وقت الشاشة ومعظم مقاييس النوم. وبعد دخول السرير ارتبط الاستخدام بنوم أقصر، وبرز الارتباط مع الأنشطة التفاعلية وتعدد المهام."),
      headingNode(2, "وماذا عن الفيديوهات القصيرة؟"),
      paragraphNode("توثق الدراسة توقيت السلوك ونوعه. وفي استطلاع منفصل، قال 37% من مستخدمي تيك توك المراهقين في الولايات المتحدة إن المنصة تضر مقدار نومهم. يصف الرقم تقييم المشاركين لتجربتهم، بينما تقيس الدراسة النيوزيلندية أوقات الاستخدام والنوم. ويجيب كل منهما عن سؤال مختلف.")
    ),
    sources: [
      {
        kind: "study",
        title: "استخدام الشاشات وقت النوم ومدة النوم وجودته لدى اليافعين",
        publisher: "JAMA Pediatrics",
        url: "https://pubmed.ncbi.nlm.nih.gov/39226046/",
        published_date: "2024-09-03",
        note: "دراسة رصدية بقياسات متكررة.",
        sort_order: 0,
      },
      {
        kind: "data",
        title: "تجارب المراهقين على تيك توك وإنستغرام وسناب شات",
        publisher: "Pew Research Center",
        url: pewPlatforms,
        published_date: "2026-04-15",
        note: "استطلاع ذاتي، يتضمن مقارنة إجابات مستخدمي كل منصة عن النوم.",
        sort_order: 1,
      },
    ],
  },
  {
    slug: "demo-sourced-hbsc-social-media-data",
    type: "data_report",
    kicker: "بيانات المراهقين",
    title: "من 7% إلى 11%: الاستخدام الإشكالي لمنصات التواصل لدى المراهقين",
    subtitle: "ماذا يرصد مسح السلوك الصحي لطلبة المدارس، وكيف تُقرأ المقارنة بين جولتيه؟",
    excerpt: "وجد مسح دولي ارتفاعاً بأربع نقاط مئوية بين جولتي 2018 و2022 في نسبة من ظهرت لديهم مؤشرات استخدام إشكالي.",
    demoCoverFile: "cover-data.png",
    demoCoverAlt: "مجموعة من الأشخاص يمسكون هواتفهم في الهواء الطلق",
    demoCoverCaption: "صورة توضيحية، لا تظهر مشاركين في المسح",
    demoCoverCredit: "fauxels / Pexels",
    demoCoverSourceUrl: "https://www.pexels.com/photo/photo-of-people-holding-their-phones-3228759/",
    type_data: {
      data_source: "مسح السلوك الصحي لطلبة المدارس (HBSC)، مكتب منظمة الصحة العالمية لأوروبا",
      sample_size: "نحو 280 ألف مشارك في الجولة الأحدث",
      dataset_url: whoHbscReport,
      methodology_note: "استبيان لطلبة في أعمار 11 و13 و15 سنة عبر 44 بلداً ومنطقة في جولة 2021–2022. الأرقام مأخوذة من تقرير المسح المنشور.",
    },
    content_json: document(
      paragraphNode("في تقرير نشره المكتب الإقليمي لمنظمة الصحة العالمية لأوروبا عام 2024، بلغت نسبة المراهقين الذين ظهرت لديهم مؤشرات استخدام إشكالي لوسائل التواصل 11% في جولة 2022، مقابل 7% في جولة 2018."),
      {
        type: "dataChartBlock",
        attrs: {
          title: "نسبة المراهقين الذين ظهرت لديهم مؤشرات استخدام إشكالي",
          chartType: "bar",
          unit: "%",
          sourceName: "منظمة الصحة العالمية لأوروبا، مسح HBSC",
          sourceUrl: whoHbscReport,
          rows: [
            { label: "2018", value: 7 },
            { label: "2022", value: 11 },
          ],
        },
      },
      headingNode(2, "ماذا يقيس المؤشر؟"),
      paragraphNode("يستند المؤشر إلى إجابات عن القدرة على ضبط الاستخدام وما يرتبط به من عواقب سلبية. وتعرض المقارنة نسباً مجمّعة لجولتين. أما تقدير وضع بلد بعينه فيحتاج إلى الرجوع إلى جداول ذلك البلد في التقرير."),
      paragraphNode("شملت الجولة الأحدث نحو 280 ألف مشارك من الفئات العمرية 11 و13 و15 سنة في 44 بلداً ومنطقة في أوروبا وآسيا الوسطى وكندا.")
    ),
    sources: [
      {
        kind: "data",
        title: "استخدام وسائل التواصل والألعاب لدى المراهقين: نتائج مسح HBSC",
        publisher: "WHO Regional Office for Europe",
        url: whoHbscReport,
        published_date: "2024-09-24",
        note: "التقرير الدولي ومنهجية المسح وجداول النتائج.",
        sort_order: 0,
      },
    ],
  },
];

export const DEMO_COLLECTION_BLUEPRINT = {
  slug: "demo-sourced-school-platforms-screen-habits",
  title: "ملف المعاينة: المدرسة والمنصات وعادات الشاشة",
  intro: "قراءة في سياسات المدارس وبيانات استخدام المراهقين وأسئلة الأسر عن حدود السن على المنصات.",
  articleSlugs: [
    "demo-sourced-australia-age-restrictions",
    "demo-sourced-australia-age-restrictions-qa",
    "demo-sourced-unesco-school-phone-bans",
    "demo-sourced-pew-teen-social-media-views",
    "demo-sourced-bedtime-screen-use-study",
    "demo-sourced-hbsc-social-media-data",
  ],
};

export function getBundledDemoCoverPath(storagePath: string): string | undefined {
  const blueprint = DEMO_ARTICLE_BLUEPRINTS.find(({ slug }) => storagePath === `demo/${slug}.png`);
  return blueprint ? `/demo/${blueprint.demoCoverFile}` : undefined;
}

export function prepareDemoArticleRecord(
  bp: DemoArticleBlueprint,
  actorId: string,
  publishedAtIso: string,
  coverMediaId: string | null = null
) {
  const plainText = extractPlainTextFromTipTap(bp.content_json);
  const readingTimeMin = calculateReadingTimeMinutes(plainText);

  return {
    type: bp.type,
    status: "published" as const,
    kicker: `معاينة · ${bp.kicker}`,
    title: bp.title,
    subtitle: bp.subtitle,
    excerpt: bp.excerpt,
    slug: bp.slug,
    content_json: bp.content_json as Json,
    content_text: plainText,
    cover_media_id: coverMediaId,
    reading_time_min: readingTimeMin,
    type_data: bp.type_data as unknown as Json,
    seo_meta: {
      meta_title: bp.title,
      meta_description: bp.excerpt,
    } as Json,
    facts_reviewed: false,
    published_at: publishedAtIso,
    is_demo: true,
    created_by: actorId,
  };
}
