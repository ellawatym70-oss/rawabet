import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { NewsletterForm } from "@/components/public/NewsletterForm";

export const metadata: Metadata = {
  title: "اتصل بنا",
  description:
    "إرشادات التواصل مع غرفة تحرير روابط لتقديم التصحيحات، حق الرد، أو مقترحات التحقيقات.",
};

export default function ContactPage() {
  return (
    <div
      className="mx-auto w-full space-y-12 px-4 py-8 md:px-6 md:py-12"
      style={{ maxWidth: "var(--container-max)" }}
    >
      <div className="mx-auto max-w-3xl space-y-8">
        <Breadcrumbs items={[{ label: "اتصل بنا" }]} />

        <header className="space-y-4 border-b border-border-hairline pb-8">
          <h1 className="font-article text-[length:var(--text-display)] font-bold leading-[var(--leading-display)] text-ink-primary">
            التواصل مع غرفة التحرير
          </h1>
          <p className="text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
            نرحّب بملاحظات القراء، وطلبات التصحيح الموثّقة، واستفسارات حق الرد والشهادات الميدانية.
          </p>
        </header>

        <div className="space-y-6 rounded-[var(--radius-container)] border border-border-hairline bg-surface-subtle p-6">
          <section className="space-y-2">
            <h2 className="text-[length:var(--text-h3)] font-semibold text-ink-primary">
              التصحيحات والتحقق من المصادر
            </h2>
            <p className="text-[length:var(--text-meta)] leading-[var(--leading-ui)] text-ink-secondary">
              عند الإبلاغ عن خطأ وقائعي أو تحديث دراسة، يُرجى إرفاق رابط المادة المعنية داخل «روابط» والمرجع الأوّلي الداعم لتسريع المراجعة وإدراج التصحيح العلني.
            </p>
          </section>

          <section className="space-y-2 border-t border-border-hairline pt-4">
            <h2 className="text-[length:var(--text-h3)] font-semibold text-ink-primary">
              مقترحات التحقيقات والقصص
            </h2>
            <p className="text-[length:var(--text-meta)] leading-[var(--leading-ui)] text-ink-secondary">
              تُراجع جميع مقترحات الكتابات والتجارب عبر مسار التحرير الداخلي التزاماً بمعايير التوثيق والخصوصية المنشورة في{" "}
              <Link
                href="/editorial-policy"
                className="font-medium text-accent-primary hover:text-accent-primary-hover"
              >
                السياسة التحريرية
              </Link>
              .
            </p>
          </section>

          <section className="space-y-2 border-t border-border-hairline pt-4">
            <h2 className="text-[length:var(--text-h3)] font-semibold text-ink-primary">
              الشفافية والوصول
            </h2>
            <p className="text-[length:var(--text-meta)] leading-[var(--leading-ui)] text-ink-secondary">
              لا تطلب المنصة أي بيانات شخصية لتصفح الأرشيف أو استخدام{" "}
              <Link
                href="/saved"
                className="font-medium text-accent-primary hover:text-accent-primary-hover"
              >
                قائمة القراءة لاحقاً
              </Link>
              . ويمكن لفريق التحرير الوصول عبر{" "}
              <Link
                href="/login"
                className="font-medium text-ink-primary underline decoration-1 underline-offset-4 hover:text-accent-primary"
              >
                بوابة غرفة الأخبار
              </Link>
              .
            </p>
          </section>
        </div>
      </div>

      <NewsletterForm />
    </div>
  );
}
