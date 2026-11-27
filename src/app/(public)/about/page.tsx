import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/brand/BrandMark";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { NewsletterForm } from "@/components/public/NewsletterForm";
import { getPublicAuthors } from "@/lib/public/queries";

export const metadata: Metadata = {
  title: "عن روابط",
  description:
    "تعريف برسالة روابط في الصحافة العربية الهادئة حول إدمان الشاشات واقتصاد الانتباه، وقصة الشعار وهيئة التحرير.",
};

async function AboutTeamSection() {
  const authors = await getPublicAuthors();
  if (authors.length === 0) return null;

  return (
    <section
      aria-labelledby="about-team-heading"
      className="space-y-4 border-t border-border-hairline pt-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="about-team-heading"
          className="font-article text-[length:var(--text-h2)] font-bold leading-[var(--leading-h2)] text-ink-primary"
        >
          هيئة التحرير والكتّاب
        </h2>
        <Link
          href="/authors"
          className="text-[length:var(--text-meta)] font-medium text-accent-primary hover:text-accent-primary-hover"
        >
          صفحات الكتّاب
        </Link>
      </div>

      <ul className="divide-y divide-border-hairline">
        {authors.map((member) => (
          <li key={member.id} className="space-y-1 py-4">
            <Link
              href={`/authors/${encodeURIComponent(member.slug)}`}
              className="text-[length:var(--text-ui)] font-semibold text-ink-primary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
            >
              <bdi>{member.fullName}</bdi>
            </Link>
            {member.bio ? (
              <p className="text-[length:var(--text-meta)] leading-[var(--leading-meta)] text-ink-secondary">
                {member.bio}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function AboutPage() {
  return (
    <div
      className="mx-auto w-full space-y-12 px-4 py-8 md:px-6 md:py-12"
      style={{ maxWidth: "var(--container-max)" }}
    >
      <div className="mx-auto max-w-3xl space-y-10">
        <Breadcrumbs items={[{ label: "من نحن" }]} />

        <header className="space-y-4 border-b border-border-hairline pb-8">
          <h1 className="font-article text-[length:var(--text-display)] font-bold leading-[var(--leading-display)] text-ink-primary">
            عن «روابط»: ما الذي انقطع؟
          </h1>
          <p className="font-article text-[length:var(--text-article)] leading-[var(--leading-article)] text-ink-primary">
            «روابط» منصة صحفية عربية متخصصة في قضية إدمان الشاشات واقتصاد الانتباه وآثارهما على الروابط الأسرية والاجتماعية والنفسية والمهنية. نكتب بالتقصي والحكاية والتحليل لا بالوعظ أو التخويف، لأن فهم الظاهرة خطوة أولى نحو استعادة الانتباه.
          </p>
        </header>

        {/* Story of the Fractured Link BrandMark */}
        <section
          aria-labelledby="logo-story-heading"
          className="flex flex-col items-start gap-6 rounded-[var(--radius-container)] border border-border-hairline bg-surface-subtle p-6 sm:flex-row sm:items-center"
        >
          <div className="shrink-0 rounded-[var(--radius-control)] border border-border-hairline bg-surface-canvas p-4">
            <BrandMark size={52} />
          </div>
          <div className="space-y-2">
            <h2
              id="logo-story-heading"
              className="font-article text-[length:var(--text-h2)] font-bold leading-[var(--leading-h2)] text-ink-primary"
            >
              قصة شعار «الرابط المكسور»
            </h2>
            <p className="text-[length:var(--text-meta)] leading-[var(--leading-ui)] text-ink-secondary">
              يمثّل الشعار حلقتين متعامدتين: حلقة صلبة متماسكة تمثّل العلاقة الإنسانية، وأخرى طينية منفرجة من الجانب الداخلي في موضع التماس. لم ينقطع الوصل بالكامل، لكنه يحمل شرخاً صامتاً يدعو إلى الإصغاء قبل القطيعة.
            </p>
          </div>
        </section>

        {/* Calm Journalism Principles */}
        <section
          aria-labelledby="manifesto-heading"
          className="space-y-4 font-article text-[length:var(--text-article)] leading-[var(--leading-article)] text-ink-primary"
        >
          <h2
            id="manifesto-heading"
            className="text-[length:var(--text-h2)] font-bold leading-[var(--leading-h2)]"
          >
            المفارقة الحاكمة: الصحافة الهادئة
          </h2>
          <p>
            لا يجوز لمنصة تناقش استنزاف الانتباه أن تتبنى آليات التصميم الإدماني نفسها. لذلك تلتزم «روابط» بالابتعاد عن التمرير اللانهائي، والتشغيل التلقائي للفيديو، والنوافذ التي تقطع القراءة، وعدادات الاستعجال الحمراء، وبكسلات التتبع الإعلانية.
          </p>
          <p>
            هدفنا واضح وبسيط: أن تقرأ مادة موثّقة بمصادرها الكاملة في عمود واحد مريح للعين، ثم تغلق الشاشة وأنت أهدأ وأوعى.
          </p>
        </section>

        <Suspense fallback={null}>
          <AboutTeamSection />
        </Suspense>

        <div className="flex flex-wrap items-center gap-4 border-t border-border-hairline pt-6 text-[length:var(--text-meta)]">
          <Link
            href="/editorial-policy"
            className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] border border-border-control bg-surface-elevated px-4 font-medium text-ink-primary transition-colors duration-[var(--motion-fast)] hover:bg-surface-subtle"
          >
            اطّلع على السياسة التحريرية والمصادر
          </Link>
          <Link
            href="/contact"
            className="inline-flex min-h-[44px] items-center font-medium text-accent-primary hover:text-accent-primary-hover"
          >
            التواصل مع غرفة التحرير
          </Link>
        </div>
      </div>

      <NewsletterForm />
    </div>
  );
}
