import Link from "next/link";
import {
  ArrowLeft,
  BarChart2,
  BookOpen,
  FileSearch,
  FileText,
  MessageSquareQuote,
  Newspaper,
} from "lucide-react";
import type { EditorialArticleType } from "@/components/ui/Badge";

interface SectionCardMeta {
  type: EditorialArticleType;
  label: string;
  purpose: string;
  toolsPreview: string;
  Icon: typeof FileText;
}

const SECTION_CARDS: SectionCardMeta[] = [
  {
    type: "news",
    label: "خبر",
    purpose: "متابعة آنية دقيقة لواقعة أو تقرير جديد أو قرار مؤسسي في عالم الشاشات.",
    toolsPreview: "المصدر المباشر · خط المكان · صندوق سياق · اقرأ أيضاً",
    Icon: Newspaper,
  },
  {
    type: "investigation",
    label: "تحقيق",
    purpose: "تقصٍّ معمّق بمنهجية فحص واضحة ووثائق وخط زمني وحق الرد.",
    toolsPreview: "فصول التحقيق · خط زمني · وثيقة وحق الرد · رقم بمصدر",
    Icon: FileSearch,
  },
  {
    type: "article",
    label: "مقال",
    purpose: "تحليل معمّق أو قراءة في دراسة أو رأي نقدي موثق بالإحالات.",
    toolsPreview: "اقتباس بارز · صندوق سياق · صورة بمصدر · اقرأ أيضاً",
    Icon: FileText,
  },
  {
    type: "interview",
    label: "حوار",
    purpose: "مقابلة موثقة مع باحث أو مختص أو صاحب شهادة، بصيغة سؤال وجواب.",
    toolsPreview: "بطاقة وصورة الضيف · كتل سؤال وجواب · اقتباس افتتاحي · فيديو",
    Icon: MessageSquareQuote,
  },
  {
    type: "story",
    label: "قصة / تجربة",
    purpose: "سرد إنساني أو يوميات تجربة واقعية تلتقط أثر الشاشات على العلاقات.",
    toolsPreview: "فاصل مشهد/يوميات · صورة عريضة · اقتباس · تنويه الخصوصية",
    Icon: BookOpen,
  },
  {
    type: "data_report",
    label: "تقارير",
    purpose: "عرض موثّق لموضوع أو ظاهرة، مع شرح المصادر والمنهجية وإضافة الجداول عند الحاجة.",
    toolsPreview: "رسم بياني تفاعلي + جدول · رقم بمصدر · صندوق منهجية · حجم العينة",
    Icon: BarChart2,
  },
];

export function SectionPickerStep() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary">
            اختر القسم الصحفي للمادة الجديدة
          </h1>
          <p className="text-[length:var(--text-meta)] text-ink-secondary">
            يتكيّف شريط الأدوات وقائمة الفحص وحقول المحرر تلقائياً مع القالب الذي تختاره، ويمكنك تغييره لاحقاً ما دامت المادة مسودة.
          </p>
        </div>

        <Link
          href="/studio/articles"
          className="inline-flex min-h-[38px] items-center rounded-[var(--radius-control)] border border-border-control bg-surface-elevated px-3.5 text-[length:var(--text-meta)] font-medium text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-ink-primary"
        >
          العودة إلى المواد
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {SECTION_CARDS.map((card) => {
          const Icon = card.Icon;
          return (
            <Link
              key={card.type}
              href={`/studio/articles/new?type=${card.type}`}
              className="group flex flex-col justify-between gap-4 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-5 transition-colors duration-[var(--motion-fast)] hover:border-accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[length:var(--text-h3)] font-semibold text-ink-primary">
                    <Icon
                      size={18}
                      strokeWidth={1.75}
                      className="text-accent-primary"
                      aria-hidden="true"
                    />
                    <span>{card.label}</span>
                  </span>

                  <ArrowLeft
                    size={16}
                    strokeWidth={1.5}
                    className="text-ink-muted transition-colors duration-[var(--motion-fast)] group-hover:text-accent-primary"
                    aria-hidden="true"
                  />
                </div>

                <p className="text-[length:var(--text-meta)] leading-[var(--leading-meta)] text-ink-secondary">
                  {card.purpose}
                </p>
              </div>

              <p className="border-t border-border-hairline pt-2.5 text-[length:var(--text-caption)] text-ink-muted">
                {card.toolsPreview}
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
