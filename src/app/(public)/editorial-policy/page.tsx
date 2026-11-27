import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";

export const metadata: Metadata = {
  title: "السياسة التحريرية والمصادر",
  description:
    "معايير التحقق العلمي، إسناد المصادر، حق الرد، سجل التصحيحات العلني، والتزام الخصوصية في منصة روابط.",
};

export default function EditorialPolicyPage() {
  return (
    <div
      className="mx-auto w-full px-4 py-8 md:px-6 md:py-12"
      style={{ maxWidth: "var(--container-max)" }}
    >
      <div className="mx-auto max-w-3xl space-y-10">
        <Breadcrumbs items={[{ label: "السياسة التحريرية والمصادر" }]} />

        <header className="space-y-4 border-b border-border-hairline pb-8">
          <h1 className="font-article text-[length:var(--text-display)] font-bold leading-[var(--leading-display)] text-ink-primary">
            السياسة التحريرية ومعايير التوثيق
          </h1>
          <p className="text-[length:var(--text-ui)] leading-[var(--leading-ui)] text-ink-secondary">
            تخضع جميع المواد المنشورة في «روابط» لبوابة تدقيق تحريرية ومصدرية قبل إتاحتها للقراء.
          </p>
        </header>

        <div className="space-y-8 font-article text-[length:var(--text-article)] leading-[var(--leading-article)] text-ink-primary">
          <section className="space-y-3">
            <h2 className="text-[length:var(--text-h2)] font-bold leading-[var(--leading-h2)]">
              ١. إسناد كل رقم ودراسة لمصدره
            </h2>
            <p>
              لا يُسمح بنشر أي تحقيق استقصائي أو تقرير بيانات أو بطاقة رقمية بارزة دون إرفاق المصدر الأصلي للدراسة أو الوثيقة أو قاعدة البيانات. وتخضع التحقيقات لمراجعة منهجية توضّح ما تم فحصه وحدود العينة.
            </p>
          </section>

          <section className="space-y-3 border-t border-border-hairline pt-6">
            <h2 className="text-[length:var(--text-h2)] font-bold leading-[var(--leading-h2)]">
              ٢. حق الرد وسجل التصحيحات العلني
            </h2>
            <p>
              تلتزم «روابط» بإتاحة حق الرد للجهات أو المؤسسات الوارد ذكرها في التحقيقات قبل النشر وتوثيق نتيجة التواصل. وفي حال وقوع خطأ وقائعي بعد النشر، يُعدّل النص مع تثبيت إشعار تصحيح علني ومؤرّخ في ذيل المادة دون إخفاء صامت.
            </p>
          </section>

          <section className="space-y-3 border-t border-border-hairline pt-6">
            <h2 className="text-[length:var(--text-h2)] font-bold leading-[var(--leading-h2)]">
              ٣. الفصل الصارم بين الخبر والرأي والتجربة
            </h2>
            <p>
              يحمل كل عمل صحفي شارة نوعه الصريحة (خبر، تحقيق، مقال، حوار، قصة، تقرير بيانات)، مع إظهار تنويه واضح على مقالات الرأي بأن الآراء تعبّر عن طرح كاتبها الموثّق لا عن تقرير إخباري، وحفظ خصوصية المشاركين في القصص الواقعية عند اللزوم.
            </p>
          </section>

          <section className="space-y-3 border-t border-border-hairline pt-6">
            <h2 className="text-[length:var(--text-h2)] font-bold leading-[var(--leading-h2)]">
              ٤. الخصوصية وغياب التتبع الإعلاني
            </h2>
            <p>
              لا تستخدم المنصة أي بكسلات تتبّع إعلانية أو ملفات تعريف ارتباط تسويقية. كما تعمل ميزة «قائمة القراءة لاحقاً» محلياً على متصفح القارئ فقط، وتُضَمَّن مقاطع الفيديو بواجهة تشغيل عند النقر تحترم الخصوصية.
            </p>
          </section>
        </div>

        <div className="border-t border-border-hairline pt-6 text-[length:var(--text-meta)]">
          <Link
            href="/contact"
            className="font-medium text-accent-primary hover:text-accent-primary-hover"
          >
            طلب تصحيح أو مراسلة هيئة التحرير
          </Link>
        </div>
      </div>
    </div>
  );
}
