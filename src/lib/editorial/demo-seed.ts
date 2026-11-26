import type { Database, Json } from "@/types/database";
import {
  calculateReadingTimeMinutes,
  extractPlainTextFromTipTap,
} from "@/lib/editorial/helpers";
import type { ArticleSourceInput, ArticleTypeData } from "@/lib/editorial/types";

type ArticleType = Database["public"]["Enums"]["article_type"];

export interface DemoArticleBlueprint {
  slug: string;
  type: ArticleType;
  kicker: string;
  title: string;
  subtitle: string;
  excerpt: string;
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

export const DEMO_ARTICLE_BLUEPRINTS: DemoArticleBlueprint[] = [
  {
    slug: "demo-news-attention-rules-guide",
    type: "news",
    kicker: "متابعة تنظيمية",
    title: "أوروبا تختبر قيوداً افتراضية على التمرير اللانهائي للمراهقين",
    subtitle:
      "مقترحات تشريعية تلزم المنصات الرقمية بتعطيل التشغيل التلقائي وإشعارات منتصف الليل للحسابات الناشئة.",
    excerpt:
      "تبحث لجان برلمانية أوروبية ضوابط تلزم المنصات الكبرى بتعطيل التمرير اللانهائي وإشعارات ما بعد العاشرة ليلاً تلقائياً للقاصرين.",
    preferredAngleSlug: "persuasive-design",
    type_data: {
      highlights: [
        "إيقاف التمرير اللانهائي والتشغيل التلقائي ضمن الإعدادات الافتراضية.",
        "حظر التنبيهات الترويجية بين العاشرة مساءً والسادسة صباحاً للحسابات الصغرى.",
        "اعتماد بدائل تحقق عمري تحفظ الخصوصية دون تخزين هويات شخصية.",
      ],
      source_name: "وثائق المشاورات البرلمانية للخدمات الرقمية (معاينة تجريبية)",
      location: "بروكسل",
      update_note: "نسخة معاينة تحريرية محدثة — صياغة تجريبية للتجارب الشكلية.",
    },
    content_json: {
      type: "doc",
      content: [
        paragraphNode(
          "ناقشت لجان متخصصة في السياسات الرقمية مسودة توصيات جديدة تضع حداً لتصميم واجهات الجذب المستمر الموجهة للفئات العمرية الصغيرة، مع تركيز خاص على خاصيتي التمرير اللانهائي والتشغيل المتتابع للمقاطع القصيرة."
        ),
        paragraphNode(
          "وبحسب ما أوردته الورقة المرجعية للاستشارة التنظيمية، فإن الإجراء يستهدف تحويل ميزات «الإيقاف الهادئ» من خيارات مدفونة في القوائم الفرعية إلى وضع افتراضي يبدأ به المستخدم منذ اللحظة الأولى."
        ),
        headingNode(2, "ما الذي يتغير في تجربة المستخدم؟"),
        paragraphNode(
          "في حال إقرار الصيغة النهائية، ستُطالب المنصات بمنح المستخدم فاصل توقف واضحاً بعد عدد محدد من البطاقات أو الدقائق، وإلغاء التنبيهات الليلية غير العاجلة بشكل افتراضي ما لم يطلبها المستخدم البالغ صراحة."
        ),
      ],
    },
    sources: [
      {
        kind: "document",
        title: "ملخص استشارة تصميم الواجهات المسؤولة وحماية القاصرين",
        publisher: "أرشيف السياسات الرقمية (مرجع معاينة)",
        url: null,
        published_date: "2026-10-01",
        note: "بيانات مرجعية نموذجية لاستعراض قالب الخبر.",
        sort_order: 0,
      },
    ],
  },
  {
    slug: "demo-investigation-night-notifications",
    type: "investigation",
    kicker: "تحقيق ميداني",
    title: "خلف الشاشة المضيئة: كيف تُبرمَج إشعارات ما بعد منتصف الليل",
    subtitle:
      "رصد تطبيقي لأنماط التنبيهات الدفعية عبر عشرة تطبيقات شائعة وكلفة تعطيلها داخل قوائم الإعدادات.",
    excerpt:
      "تتبعنا على مدى أربعة أسابيع توقيت الإشعارات الدفعية الليلية وعدد النقرات المطلوبة لإيقافها دون تعطيل التنبيهات الأساسية.",
    preferredAngleSlug: "sleep",
    type_data: {
      highlights: [
        "60% من التطبيقات المختبرة تُفعّل تنبيهات التشويق التلقائية فور التثبيت.",
        "إيقاف الإشعارات الترويجية دون المساس بالرسائل الهامة يتطلب ما بين 4 و7 خطوات.",
        "الدفعة الثانية من التنبيهات تصل غالباً بعد 22 دقيقة من إغلاق التطبيق.",
      ],
      question:
        "كيف توقّت التطبيقات الشائعة إشعاراتها المسائية، وما العوائق التصميمية أمام إيقافها بسهولة؟",
      methodology:
        "تجربة مراقبة ميدانية استمرت 28 يوماً على هاتف اختباري بحسابات نظيفة دون تفاعل مسبق، مع تسجيل الطوابع الزمنية وتصوير شاشات مسار الإعدادات.",
      started_at: "2026-09-12",
      right_of_reply_status:
        "قيد التوثيق: أُرسلت ملخصات النتائج للجهات الممثلة ضمن حق الرد.",
    },
    content_json: {
      type: "doc",
      content: [
        paragraphNode(
          "عند الساعة الحادية عشرة والنصف ليلاً، وبعد نصف ساعة من ترك الهاتف جانباً، أضاءت الشاشة بتنبيه لا يحمل رسالة من شخص قريب ولا موعداً طارئاً، بل عبارة تحفيزية عامة تدعو للعودة السريعة خشية «فوات النقاش»."
        ),
        {
          type: "chapterBreak",
          attrs: {
            label: "الفصل الأول",
            title: "هندسة العودة المتأخرة",
          },
        },
        paragraphNode(
          "خلال أربعة أسابيع من القياس اليومي الموثق، برز نمط متكرر في توقيت الإشعارات: فبينما تقل الرسائل الحقيقية ليلاً، ترتفع نسبة الإشعارات الخوارزمية التي تعوّض صمت المستخدم بدفع لطيف متكرر."
        ),
        {
          type: "pullStatBlock",
          attrs: {
            value: "60%",
            label: "نسبة التطبيقات التي فعّلت الإشعارات التحفيزية افتراضياً عند التثبيت في العينة التجريبية",
            sourceName: "سجل الرصد الاختباري — روابط (معاينة)",
            sourceUrl: "",
          },
        },
        {
          type: "calloutBox",
          attrs: {
            variant: "methodology",
            title: "كيف حققنا في هذه العينة؟",
            body: "ثبّتنا عشرة تطبيقات اجتماعية وترفيهية على جهاز معزول دون إدخال اهتمامات مسبقة، ودوّنا كل إشعار وارد بين التاسعة مساءً والسادسة صباحاً مع احتساب عدد خطوات التعطيل داخل كل تطبيق.",
            sourceLabel: "بروتوكول التوثيق الميداني",
            sourceUrl: "",
          },
        },
        {
          type: "timelineBlock",
          attrs: {
            title: "مسار التنبيه النموذجي بعد إغلاق التطبيق",
            items: [
              {
                date: "الدقيقة 0",
                heading: "إغلاق الجلسة المسائية",
                detail: "يتوقف المستخدم عن التمرير ويقفل الشاشة في نهاية اليوم.",
              },
              {
                date: "الدقيقة 22",
                heading: "تنبيه استدعاء أول",
                detail: "رسالة تلخّص نشاطاً عاماً أو مقترحاً لا يخص المستخدم مباشرة.",
              },
              {
                date: "بعد ساعتين",
                heading: "تذكير «ربما فاتك»",
                detail: "دفع ليلي يستخدم صياغة فضولية لإعادة فتح الدورة.",
              },
            ],
          },
        },
        paragraphNode(
          "الفجوة الكبرى لم تكن في إرسال الإشعار وحده، بل في تداخل التصنيفات داخل الإعدادات بحيث يخشى المستخدم كتم التنبيهات فيخسر الرسائل المهمة."
        ),
      ],
    },
    sources: [
      {
        kind: "data",
        title: "سجل رصد الإشعارات الليلية عبر عشرة تطبيقات (مجموعة معاينة)",
        publisher: "وحدة التحقيقات الرقمية — روابط",
        url: null,
        published_date: "2026-10-08",
        note: "قاعدة بيانات مرجعية للعرض التحريري.",
        sort_order: 0,
      },
      {
        kind: "study",
        title: "Sleep Disturbance and Evening Smartphone Notifications",
        publisher: "Journal of Behavioral Sleep Medicine",
        url: null,
        published_date: "2025-05-14",
        note: "دراسة خلفية حول علاقة التنبيهات بتقطع النوم العميق.",
        sort_order: 1,
      },
    ],
  },
  {
    slug: "demo-article-slow-reading-return",
    type: "article",
    kicker: "مقال تحليلي",
    title: "عودة القراءة البطيئة: لماذا يحتاج الفهم إلى مساحة بلا تنبيهات",
    subtitle:
      "قراءة هادئة في أزمة الانتباه المعاصرة، ولماذا تصبح الواجهة الصحفية الخالية من التشتيت فعل مقاومة معرفياً.",
    excerpt:
      "الانتباه ليس مورداً لا ينضب؛ حين تتحول كل صفحة إلى سباق لافتات وأزرار، يفقد القارئ قدرته على التأمل العميق والمقارنة المتأنية.",
    preferredAngleSlug: "attention",
    type_data: {
      highlights: [
        "الانقطاع المتكرر أثناء القراءة يضاعف زمن استعادة التركيز المعرفي.",
        "العمود التحريري الواحد يحمي سياق الحجة ويخفض إرهاق اتخاذ القرار.",
      ],
      article_subtype: "analysis",
      show_opinion_disclaimer: true,
    },
    content_json: {
      type: "doc",
      content: [
        paragraphNode(
          "لا يبدأ الإرهاق الرقمي عندما نفتح المقال الطويل، بل حين نحاول قراءته في بيئة صُمّمت لتقنعنا طوال الوقت بأن ثمة شيئاً أكثر إلحاحاً ينتظرنا في الهامش أو في البطاقة المجاورة."
        ),
        {
          type: "blockquote",
          content: [
            paragraphNode(
              "النص الهادئ لا يطلب من القارئ وقتاً أطول فحسب، بل يعده بألا يسرق انتباهه بين فقرة وأخرى."
            ),
          ],
        },
        paragraphNode(
          "في تقاليد الصحافة الرصينة، كان اتساع الهامش الأبيض حول الكلمات جزءاً من التفكير لا فراغاً ميتاً. استعادة هذه المسافة اليوم لا تعني الحنين للورق، بل تطبيق هندسة تحريرية تحترم إيقاع العين العربية وسكون القراءة."
        ),
        { type: "editorialDivider" },
        headingNode(2, "من النقرة السريعة إلى الفهم التراكمي"),
        paragraphNode(
          "حين نقيس نجاح المادة بمدى وضوحها وترابط مصادرها لا بعدد التنبيهات التي تصنعها، تتغير طبيعة الكتابة نفسها: تهدأ النبرة، وتتراجع المبالغات، وتبقى الأسئلة الجوهرية في الصدارة."
        ),
      ],
    },
    sources: [
      {
        kind: "study",
        title: "Skimming vs. Deep Reading in Digital Environments",
        publisher: "Reading Research Quarterly",
        url: null,
        published_date: "2024-11-01",
        note: "مرجع حول أثر البيئات مزدحمة الروابط على الاستيعاب القرائي.",
        sort_order: 0,
      },
    ],
  },
  {
    slug: "demo-interview-neuroscience-sleep",
    type: "interview",
    kicker: "حوار خاص",
    title: "حديث الصمت الرقمي: كيف نستعيد حدود اليوم دون قطيعة تقنية",
    subtitle:
      "حوار مع الباحثة د. سلمى المنصور حول السلوك الليلي أمام الشاشات وبناء روتين رقمي لا يقوم على الشعور بالذنب.",
    excerpt:
      "ترى الباحثة في علوم النوم د. سلمى المنصور أن الحل المستدام لا يكمن في حملات المقاطعة الحادة، بل في قواعد مكانية وزمنية واضحة داخل البيت.",
    preferredAngleSlug: "sleep",
    type_data: {
      highlights: [
        "الساعة الأخيرة قبل النوم تحدد عمق الراحة الذهنية أكثر من عدد ساعات الاستخدام نهاراً.",
        "نقل الشاحن خارج غرفة النوم خطوة عملية تفوق تطبيقات الحظر قسوة وفعالية.",
      ],
      guest_name: "د. سلمى المنصور",
      guest_role: "باحثة في علوم النوم والإدراك السلوكي",
      guest_bio:
        "متخصصة في أبحاث جودة النوم وتأثير الإضاءة والأجهزة الذكية في الإيقاع الحيوي اليومي للمراهقين والبالغين.",
      interview_date: "2026-10-12",
      lead_quote:
        "لسنا بحاجة إلى هجر التقنية، بل إلى استعادة حقنا في إغلاق الباب رقمياً عند نهاية اليوم.",
    },
    content_json: {
      type: "doc",
      content: [
        paragraphNode(
          "في هذا الحوار، تضع د. سلمى المنصور النقاط على الحروف حول الفرق بين الاستخدام الوظيفي الواعي وبين الدوران اللاإرادي في الشاشات قبل النوم، مقدمةً بدائل هادئة وقابلة للتطبيق اليومي."
        ),
        {
          type: "qaBlock",
          attrs: {
            speaker: "د. سلمى المنصور",
            question:
              "لماذا نجد صعوبة بالغة في إغلاق الهاتف ليلاً رغم شعورنا الفعلي بالنعاس والإرهاق؟",
            answer:
              "لأن الجسد يطلب الراحة، بينما يستجيب الدماغ لمحفزات بصرية متجددة تؤخر إفراز إشارات التهدئة. المشكلة غالباً في لحظة الحسم عند منتصف الليل حين تنخفض طاقة ضبط النفس بعد يوم طويل من العمل.",
          },
        },
        {
          type: "qaBlock",
          attrs: {
            speaker: "د. سلمى المنصور",
            question:
              "هل تنجح تجربة «الصيام الرقمي» التام ليومين ثم العودة المعتادة، أم ثمة أسلوب أكثر هدوءاً؟",
            answer:
              "القطيعة المؤقتة تشبه الحمية القاسية؛ تعطي راحة سريعة ثم يعود النمط القديم. الأنجح هو بناء حدود ثابتة مثل ساعة صباحية بلا أخبار، وشحن الهاتف خارج غرفة النوم دائماً.",
          },
        },
        paragraphNode(
          "وتختتم د. المنصور حديثها بالتأكيد على أن استعادة التوازن الرقمي تبدأ بتغيير البيئة المحيطة لا بمخاصمة النفس كل مساء."
        ),
      ],
    },
    sources: [
      {
        kind: "interview",
        title: "مقابلة تحريرية مسجّلة مع د. سلمى المنصور (عينة معاينة)",
        publisher: "روابط — قسم الحوارات",
        url: null,
        published_date: "2026-10-12",
        note: "نموذج معاينة لتجربة عرض قالب الحوار.",
        sort_order: 0,
      },
    ],
  },
  {
    slug: "demo-story-seven-days-grayscale",
    type: "story",
    kicker: "تجربة معايشة",
    title: "سبعة أيام بشاشة رمادية: يوميات الخروج الهادئ من إلحاح الألوان",
    subtitle:
      "قراءة شخصية لتجربة تحويل شاشة الهاتف إلى التدرج الرمادي أسبوعاً كاملاً ومراقبة تحول الرغبة في التفحص.",
    excerpt:
      "ماذا يحدث حين تختفي شارة الإشعارات الحمراء وتصبح الصور الصاخبة مجرد ظلال هادئة؟ تدوين يومي لأسبوع من التجربة.",
    preferredAngleSlug: "design",
    type_data: {
      highlights: [
        "انخفض تفحص الشاشة بلا هدف ملحوظ منذ المساء الثالث.",
        "استعادت الدفاتر الورقية وظيفتها في تدوين الخواطر الصباحية.",
      ],
      story_format: "diary",
      narrator: "طارق العبدالله",
      duration: "7 أيام",
      privacy_names_changed: true,
    },
    content_json: {
      type: "doc",
      content: [
        paragraphNode(
          "في الصباح الأول، بدت الشاشة كأنها جريدة قديمة بهت حبرها. كانت أصابعي لا تزال تعرف موضع الأيقونات غيباً، لكن البصر لم يجد في الزوايا اللونية ما يستدرجه للبقاء أطول من اللازم."
        ),
        {
          type: "chapterBreak",
          attrs: {
            label: "اليوم الثالث",
            title: "حين يفقد التمرير جاذبيته الصاخبة",
          },
        },
        paragraphNode(
          "بحلول المساء الثالث، أدركت كم من وقتي كان يضيع لا لقراءة خبر أو حديث مهم، بل لمجرد المرور بين مساحات لونية مشبعة تصنع إثارة بصرية زائفة. وضعت الهاتف على الطاولة وأكملت قراءة فصل كامل من كتاب ورقي."
        ),
        {
          type: "calloutBox",
          attrs: {
            variant: "context",
            title: "ملاحظة حول الشاشة الرمادية",
            body: "ميزة التدرج الرمادي متوفرة افتراضياً في إعدادات تسهيلات الاستخدام على معظم الهواتف الحديثة، ولا تحتاج إلى تثبيت تطبيقات إضافية.",
            sourceLabel: "إضاءة سياقية",
            sourceUrl: "",
          },
        },
        paragraphNode(
          "في ختام الأسبوع، لم أعد إلى الألوان الكاملة إلا في ساعات العمل التصويري فقط، محتفظاً بالرمادي كستار يحمي مساءاتي."
        ),
      ],
    },
    sources: [
      {
        kind: "study",
        title: "Grayscale Interface Interventions and Smartphone Usage",
        publisher: "Computers in Human Behavior",
        url: null,
        published_date: "2024-08-20",
        note: "دراسة حول أثر تقليل التشبع اللوني في خفض زمن الاستخدام.",
        sort_order: 0,
      },
    ],
  },
  {
    slug: "demo-data-youth-screen-hours",
    type: "data_report",
    kicker: "تقرير بيانات",
    title: "أرقام الشاشات اليومية: فجوة الساعات بين التقدير الذاتي والقياس",
    subtitle:
      "قراءة رقمية تقارن ما يقدّره المستخدمون من ساعات الشاشة بما تسجله مؤشرات الأنظمة فعلياً خلال أسبوع.",
    excerpt:
      "تكشف البيانات المقارنة في نموذج المعاينة وجود فارق يصل إلى 34% بين تصورنا الشخصي لوقت الشاشة وبين السجل الفعلي على الجهاز.",
    preferredAngleSlug: "attention",
    type_data: {
      highlights: [
        "الفارق الأوسع بين التقدير والواقع يظهر في الجلسات القصيرة المتكررة.",
        "الالتقاطات السريعة التي تقل عن دقيقتين تشكل نحو ثلث المجموع اليومي.",
      ],
      data_source: "ملف القياس المقارن للاستخدام الرقمي (بيانات معاينة)",
      collected_at: "2026-09",
      sample_size: "عينة معاينة تجريبية (480 مشاركاً)",
      dataset_url: "",
      methodology_note:
        "جُمعت بيانات المعاينة لمقارنة استبانة التقدير اليومي مع قراءات زمن الشاشة الموثّقة سبعة أيام متصلة.",
    },
    content_json: {
      type: "doc",
      content: [
        paragraphNode(
          "غالباً ما نختزل وقت الشاشة في الجلسات الطويلة التي نجلس فيها أمام فيديو أو مقال، بينما تغيب عن وعينا عشرات الفتحات الخاطفة التي تتخلل يومنا وتلتهم ساعات متصلة دون أن نشعر."
        ),
        {
          type: "dataChartBlock",
          attrs: {
            title: "مقارنة متوسط التقدير الذاتي بالقياس الفعلي (ساعات/يوم — معاينة)",
            chartType: "bar",
            unit: "ساعة",
            sourceName: "مختبر بيانات روابط (عينة معاينة)",
            sourceUrl: "",
            rows: [
              { label: "تقدير (18–24)", value: 3.4 },
              { label: "قياس فعلي (18–24)", value: 4.8 },
              { label: "تقدير (25–34)", value: 2.9 },
              { label: "قياس فعلي (25–34)", value: 4.1 },
            ],
          },
        },
        {
          type: "pullStatBlock",
          attrs: {
            value: "34%",
            label: "متوسط الفجوة المسجلة بين تقدير المستخدم وزمن الشاشة الفعلي في عينة المعاينة",
            sourceName: "ملف القياس المقارن — روابط",
            sourceUrl: "",
          },
        },
        paragraphNode(
          "تُظهر هذه الفجوة أن التغيير الحقيقي يبدأ بقياس صادق وهادئ دون لوم: فمجرد معرفة مواضع التسرب السريع يساعد القارئ على تقليصها عملياً."
        ),
      ],
    },
    sources: [
      {
        kind: "data",
        title: "الجدول المقارن لزمن الشاشة والتقدير الذاتي (مجموعة معاينة)",
        publisher: "مختبر بيانات روابط",
        url: null,
        published_date: "2026-09-25",
        note: "بيانات معاينة مخصصة لاختبار الرسوم البيانية والجداول.",
        sort_order: 0,
      },
    ],
  },
];

export const DEMO_COLLECTION_BLUEPRINT = {
  slug: "demo-collection-digital-balance",
  title: "ملف المعاينة: هندسة الانتباه وعادات الشاشة",
  intro:
    "ملف تمهيدي يجمع تحقيقاً ميدانياً وحواراً وتقرير بيانات لاستعراض بنية الملفات الخاصة في روابط.",
  articleSlugs: [
    "demo-investigation-night-notifications",
    "demo-data-youth-screen-hours",
    "demo-interview-neuroscience-sleep",
  ],
};

export function prepareDemoArticleRecord(
  bp: DemoArticleBlueprint,
  actorId: string,
  publishedAtIso: string
) {
  const plainText = extractPlainTextFromTipTap(bp.content_json);
  const readingTimeMin = calculateReadingTimeMinutes(plainText);

  return {
    type: bp.type,
    status: "published" as const,
    kicker: bp.kicker,
    title: bp.title,
    subtitle: bp.subtitle,
    excerpt: bp.excerpt,
    slug: bp.slug,
    content_json: bp.content_json as Json,
    content_text: plainText,
    cover_media_id: null,
    reading_time_min: readingTimeMin,
    type_data: bp.type_data as unknown as Json,
    seo_meta: {
      meta_title: bp.title,
      meta_description: bp.excerpt,
    } as Json,
    facts_reviewed: true,
    facts_reviewed_by: actorId,
    facts_reviewed_at: publishedAtIso,
    published_at: publishedAtIso,
    is_demo: true,
    created_by: actorId,
  };
}
