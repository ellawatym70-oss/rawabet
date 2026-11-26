import Link from "next/link";
import { BrandMark } from "@/components/brand/BrandMark";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

export default function HomePage() {
  return (
    <>
      <header className="border-b border-border-hairline bg-surface-canvas">
        <div
          className="mx-auto flex w-full items-center justify-between px-4 md:px-6"
          style={{
            maxWidth: "var(--container-max)",
            minHeight: "var(--nav-height)",
          }}
        >
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] px-1"
            aria-label="روابط — الصفحة الرئيسية"
          >
            <BrandMark size={32} withWordmark interactive />
          </Link>

          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 px-4 py-12 md:px-6 md:py-16">
        <div
          className="mx-auto w-full"
          style={{ maxWidth: "var(--measure-article-max)" }}
        >
          <h1
            className="font-article font-bold text-ink-primary"
            style={{
              fontSize: "var(--text-h1)",
              lineHeight: "var(--leading-h1)",
            }}
          >
            منصة روابط — بيئة التأسيس
          </h1>

          <p
            className="mt-6 font-article text-ink-primary"
            style={{
              fontSize: "var(--text-article)",
              lineHeight: "var(--leading-article)",
            }}
          >
            نُهيّئ في هذه المرحلة البنية الأساسية لمنصة «روابط»: اتجاه قراءة عربي
            خالص، ونظام ألوان «الورق الدافئ» و«حبر المساء»، وطباعة واضحة تجمع
            بين وضوح الواجهة وراحة القراءة الطويلة، تمهيداً لبناء قاعدة البيانات
            ومكونات النشر التحريرية.
          </p>

          <div className="mt-8 border-t border-border-hairline pt-6 flex flex-wrap items-center justify-between gap-4">
            <p
              className="text-ink-secondary"
              style={{
                fontSize: "var(--text-meta)",
                lineHeight: "var(--leading-meta)",
              }}
            >
              الحالة الحالية: نواة التطبيق مفعّلة وجاهزة للمرحلة التالية.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/design"
                className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] bg-accent-primary px-4 text-ink-on-accent transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:bg-accent-primary-hover"
                style={{ fontSize: "var(--text-meta)", fontWeight: 500 }}
              >
                مكتبة المكونات ونظام التصميم
              </Link>

              <a
                href="/api/health"
                className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] border border-border-control px-4 text-ink-primary transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:bg-surface-subtle"
                style={{ fontSize: "var(--text-meta)", fontWeight: 500 }}
              >
                فحص حالة النظام
              </a>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-border-hairline bg-surface-canvas">
        <div
          className="mx-auto flex w-full items-center justify-between px-4 py-6 md:px-6"
          style={{ maxWidth: "var(--container-max)" }}
        >
          <p
            className="text-ink-muted"
            style={{ fontSize: "var(--text-caption)" }}
          >
            روابط — صحافة هادئة تحترم الانتباه.
          </p>
        </div>
      </footer>
    </>
  );
}
