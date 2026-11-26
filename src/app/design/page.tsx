import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/brand/BrandMark";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { ArticleCard } from "@/components/ui/ArticleCard";
import { SectionDivider } from "@/components/ui/SectionDivider";
import { DesignShowcaseClient } from "./DesignShowcaseClient";

export const metadata: Metadata = {
  title: "نظام التصميم والمكونات",
  description:
    "المرجع الحي لتوكنز التصميم والطباعة العربية والمكونات الذرية لمنصة روابط.",
};

interface ColorSwatch {
  name: string;
  token: string;
  usage: string;
}

const COLOR_SWATCHES: ColorSwatch[] = [
  {
    name: "الورق الرئيسي",
    token: "--surface-canvas",
    usage: "خلفية القراءة الأساسية",
  },
  {
    name: "السطح المرتفع",
    token: "--surface-elevated",
    usage: "ألواح المحرر والحوارات",
  },
  {
    name: "السطح الهادئ",
    token: "--surface-subtle",
    usage: "صناديق المصادر والجدول",
  },
  {
    name: "الحبر الأساسي",
    token: "--ink-primary",
    usage: "العناوين ومتن القراءة",
  },
  {
    name: "الحبر الثانوي",
    token: "--ink-secondary",
    usage: "الملخصات وبيانات المادة",
  },
  {
    name: "الحبر الخافت",
    token: "--ink-muted",
    usage: "التعليقات والهوامش",
  },
  {
    name: "التمييز الطيني",
    token: "--accent-primary",
    usage: "الإجراء الرئيسي وشارة التحقيق",
  },
  {
    name: "الأخضر الهادئ",
    token: "--accent-calm",
    usage: "الحفظ والنجاح المتزن",
  },
  {
    name: "تحذير المراجعة",
    token: "--status-warning",
    usage: "قيد المراجعة وطلب التعديل",
  },
  {
    name: "لون الخطر",
    token: "--status-danger",
    usage: "الأخطاء الحرجة والحذف",
  },
];

export default function DesignSystemPage() {
  return (
    <>
      <header className="border-b border-border-hairline bg-surface-canvas">
        <div
          className="mx-auto flex w-full flex-wrap items-center justify-between gap-4 px-4 md:px-6"
          style={{
            maxWidth: "var(--container-max)",
            minHeight: "var(--nav-height)",
          }}
        >
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] px-1"
              aria-label="روابط — الصفحة الرئيسية"
            >
              <BrandMark size={32} withWordmark interactive />
            </Link>

            <nav aria-label="أقسام نظام التصميم" className="hidden items-center gap-4 md:flex">
              <a
                href="#tokens"
                className="inline-flex min-h-[44px] items-center text-[length:var(--text-meta)] font-medium text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-ink-primary"
              >
                الألوان
              </a>
              <a
                href="#typography"
                className="inline-flex min-h-[44px] items-center text-[length:var(--text-meta)] font-medium text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-ink-primary"
              >
                الطباعة
              </a>
              <a
                href="#cards"
                className="inline-flex min-h-[44px] items-center text-[length:var(--text-meta)] font-medium text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-ink-primary"
              >
                البطاقات
              </a>
              <a
                href="#interactive"
                className="inline-flex min-h-[44px] items-center text-[length:var(--text-meta)] font-medium text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-ink-primary"
              >
                المكونات
              </a>
            </nav>
          </div>

          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 px-4 py-12 md:px-6 md:py-16">
        <div
          className="mx-auto w-full space-y-16"
          style={{ maxWidth: "var(--container-max)" }}
        >
          {/* Page Title */}
          <div className="max-w-[var(--measure-article-max)] space-y-4">
            <h1 className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary">
              مكتبة مكونات روابط ونظام التصميم
            </h1>
            <p className="text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
              مرجع حي للتحقق من التباين اللوني، والطباعة العربية (<bdi>RTL</bdi>
              )، ووضعي السطح (<bdi>Read</bdi> و <bdi>Operate</bdi>)، وواجهة
              الفيديو الخصوصية دون أي نصوص وهمية.
            </p>
          </div>

          {/* Section 1: Color Tokens & Surfaces */}
          <section id="tokens" aria-labelledby="tokens-heading" className="space-y-6">
            <div className="space-y-2">
              <h2
                id="tokens-heading"
                className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary"
              >
                الألوان والأسطح الدلالية
              </h2>
              <p className="text-[length:var(--text-meta)] text-ink-secondary">
                تستمد كل المكونات ألوانها حصراً من متغيرات <bdi>tokens.css</bdi>{" "}
                مع تبديل فوري بين «الورق الدافئ» و«حبر المساء».
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {COLOR_SWATCHES.map((swatch) => (
                <div
                  key={swatch.token}
                  className="flex flex-col gap-3 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-4"
                >
                  <div
                    className="h-12 w-full rounded-[var(--radius-control)] border border-border-hairline"
                    style={{ backgroundColor: `var(${swatch.token})` }}
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <p className="text-[length:var(--text-meta)] font-semibold text-ink-primary">
                      {swatch.name}
                    </p>
                    <p className="font-mono text-[length:var(--text-caption)] text-ink-muted">
                      <bdi dir="ltr">{swatch.token}</bdi>
                    </p>
                    <p className="text-[length:var(--text-caption)] text-ink-secondary">
                      {swatch.usage}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Section 2: Arabic Typography & Reading Column */}
          <section id="typography" aria-labelledby="typography-heading" className="space-y-8">
            <div className="space-y-2">
              <h2
                id="typography-heading"
                className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary"
              >
                الطباعة العربية وعمود القراءة
              </h2>
              <p className="text-[length:var(--text-meta)] text-ink-secondary">
                تزاوج مضبوط بين <bdi>Alexandria</bdi> للواجهة ولوحة التشغيل،
                و<bdi>Amiri</bdi> لعناوين الغلاف والمقالات (<bdi dir="ltr">700</bdi>)
                ومتن القراءة الطويلة (<bdi dir="ltr">400</bdi>) بعرض أقصى{" "}
                <bdi dir="ltr">680px</bdi>.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="space-y-4 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-6 lg:col-span-5">
                <p className="text-[length:var(--text-caption)] font-medium text-ink-muted">
                  سلّم الأحجام (<bdi>Amiri</bdi> + <bdi>Alexandria</bdi>)
                </p>
                <div className="space-y-3 border-t border-border-hairline pt-4">
                  <p className="font-article text-[length:var(--text-display)] font-bold leading-[var(--leading-display)]">
                    عنوان الغلاف
                  </p>
                  <p className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)]">
                    عنوان المقال الرئيسي
                  </p>
                  <p className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)]">
                    عنوان القسم التحريري
                  </p>
                  <p className="text-[length:var(--text-h3)] font-semibold leading-[var(--leading-h3)]">
                    عنوان البطاقة المتوسطة
                  </p>
                  <p className="text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
                    نص الواجهة القياسي (<bdi dir="ltr">16px</bdi>)
                  </p>
                  <p className="text-[length:var(--text-caption)] leading-[var(--leading-caption)] text-ink-muted">
                    تعليق الصورة والبيانات الهامشية (<bdi dir="ltr">13px</bdi>)
                  </p>
                </div>
              </div>

              <article
                data-testid="reading-column"
                className="w-full max-w-[var(--measure-article-max)] space-y-5 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-6 md:p-8 lg:col-span-7"
              >
                <p className="text-[length:var(--text-caption)] font-medium text-ink-muted">
                  عيّنة تصميمية — عمود القراءة (<bdi>Amiri</bdi>)
                </p>
                <p
                  className="font-article text-[length:var(--text-article)] leading-[var(--leading-article)] text-ink-primary"
                >
                  تقدّم «روابط» صحافة عميقة وموثّقة وإنسانية تكشف أثر الشاشات
                  واقتصاد الانتباه على الروابط الأسرية والاجتماعية والنفسية
                  والمهنية، وتساعد القارئ على الفهم قبل الحكم.
                </p>
                <p
                  className="font-article text-[length:var(--text-article)] leading-[var(--leading-article)] text-ink-primary"
                >
                  نفهم قبل أن نحكم؛ نحترم وقتك وعقلك، لتقرأ ما يستحق الانتباه
                  ثم تغلق الصفحة وأنت أهدأ وأوعى.
                </p>
              </article>
            </div>
          </section>

          <SectionDivider withBrandMark label="فاصل تحريري" />

          {/* Section 4: The 3 Editorial Card Patterns */}
          <section id="cards" aria-labelledby="cards-heading" className="space-y-8">
            <div className="space-y-2">
              <h2
                id="cards-heading"
                className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary"
              >
                أنماط البطاقات التحريرية الثلاثة
              </h2>
              <p className="text-[length:var(--text-meta)] text-ink-secondary">
                ثلاثة أنماط متمايزة فقط دون تكرار صندوقي أو ظلال مكررة، باستخدام
                عناوين العمل المعتمدة في وثيقة المنتج كعيّنات تصميمية.
              </p>
            </div>

            <ArticleCard
              layout="lead"
              articleType="investigation"
              axisName="الأسباب"
              specimenLabel="عيّنة تصميمية"
              title="قصة الإدمان: متى بدأ، ومن المستفيد، ومن يُبقيه؟"
              excerpt="تحقيق استقصائي يفكك آليات اقتصاد الانتباه وكيف تحوّلت خوارزميات التوصية إلى نمط يومي يستهلك التركيز."
              authorName="هيئة تحرير روابط"
              publishedAt="2026-11-24"
              readingTimeMin={9}
            />

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <ArticleCard
                  layout="medium"
                  articleType="interview"
                  axisName="المخاطر"
                  specimenLabel="عيّنة تصميمية"
                  title="أخصائي تخاطب: الشاشات وتأخر الكلام عند الأطفال"
                  authorName="قسم الحوارات"
                  publishedAt="2026-11-25"
                  readingTimeMin={6}
                />
              </div>

              <div className="lg:col-span-5">
                <ArticleCard
                  layout="list"
                  articleType="story"
                  axisName="الحلول"
                  specimenLabel="عيّنة تصميمية"
                  title="سبعة أيام بلا هاتف ذكي: يوميات تجربة"
                  authorName="فريق التجارب الميدانية"
                  publishedAt="2026-11-26"
                  readingTimeMin={7}
                />
              </div>
            </div>
          </section>

          {/* Section 3 & 5: Interactive Client Controls, YouTubeFacade, Modal, Toast, DataTable */}
          <div id="interactive">
            <DesignShowcaseClient />
          </div>
        </div>
      </main>

      <footer className="border-t border-border-hairline bg-surface-canvas">
        <div
          className="mx-auto flex w-full flex-wrap items-center justify-between gap-4 px-4 py-6 md:px-6"
          style={{ maxWidth: "var(--container-max)" }}
        >
          <p className="text-[length:var(--text-caption)] text-ink-muted">
            روابط — صحافة هادئة تحترم الانتباه.
          </p>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center text-[length:var(--text-meta)] font-medium text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-ink-primary"
          >
            العودة إلى الرئيسية
          </Link>
        </div>
      </footer>
    </>
  );
}
