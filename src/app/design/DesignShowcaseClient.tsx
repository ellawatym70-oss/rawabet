"use client";

import { useMemo, useState } from "react";
import { Check, ExternalLink, RotateCcw } from "lucide-react";
import {
  Badge,
  type EditorialArticleStatus,
  type EditorialArticleType,
} from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn, type SortDirection } from "@/components/ui/DataTable";
import { FormField, getFieldDescribedBy } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { StateNotice } from "@/components/ui/StateNotice";
import { Textarea } from "@/components/ui/Textarea";
import { ToastProvider, useToast } from "@/components/ui/Toast";
import { YouTubeFacade } from "@/components/ui/YouTubeFacade";

interface EditorialSpecimenRow {
  id: string;
  title: string;
  type: EditorialArticleType;
  axis: string;
  status: EditorialArticleStatus;
  updatedAt: string;
  readingMinutes: number;
}

const SPECIMEN_ROWS: EditorialSpecimenRow[] = [
  {
    id: "spec-1",
    title: "قصة الإدمان: متى بدأ، ومن المستفيد، ومن يُبقيه؟",
    type: "investigation",
    axis: "الأسباب",
    status: "in_review",
    updatedAt: "2026-11-24",
    readingMinutes: 9,
  },
  {
    id: "spec-2",
    title: "أخصائي تخاطب: الشاشات وتأخر الكلام عند الأطفال",
    type: "interview",
    axis: "المخاطر",
    status: "ready",
    updatedAt: "2026-11-25",
    readingMinutes: 6,
  },
  {
    id: "spec-3",
    title: "سبعة أيام بلا هاتف ذكي: يوميات تجربة",
    type: "story",
    axis: "الحلول",
    status: "draft",
    updatedAt: "2026-11-26",
    readingMinutes: 7,
  },
];

function InteractiveShowcaseInner() {
  const { pushToast } = useToast();

  const [isLoadingDemo, setIsLoadingDemo] = useState(false);
  const [titleValue, setTitleValue] = useState(
    "قصة الإدمان: متى بدأ، ومن المستفيد، ومن يُبقيه؟"
  );
  const [urlValue, setUrlValue] = useState("");
  const [urlTouched, setUrlTouched] = useState(false);
  const [axisValue, setAxisValue] = useState("causes");
  const [summaryValue, setSummaryValue] = useState(
    "تحقيق يتتبع جذور التصميم الإدماني وآليات اقتصاد الانتباه بعيداً عن التهويل."
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [sortKey, setSortKey] = useState<string>("updatedAt");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [selectedIds, setSelectedIds] = useState<string[]>(["spec-1"]);
  const [showEmptyTable, setShowEmptyTable] = useState(false);

  const urlError =
    urlTouched && urlValue.trim().length > 0 && !urlValue.trim().startsWith("https://")
      ? "أدخل رابطاً يبدأ بـ https:// للتحقق من صحة المصدر"
      : undefined;

  const sortedRows = useMemo(() => {
    if (showEmptyTable) {
      return [];
    }
    const copy = [...SPECIMEN_ROWS];
    if (!sortDirection) {
      return copy;
    }
    copy.sort((a, b) => {
      const factor = sortDirection === "asc" ? 1 : -1;
      if (sortKey === "readingMinutes") {
        return (a.readingMinutes - b.readingMinutes) * factor;
      }
      if (sortKey === "title") {
        return a.title.localeCompare(b.title, "ar") * factor;
      }
      return a.updatedAt.localeCompare(b.updatedAt) * factor;
    });
    return copy;
  }, [showEmptyTable, sortDirection, sortKey]);

  const handleSort = (key: string) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDirection("asc");
      return;
    }
    setSortDirection((prev) =>
      prev === "asc" ? "desc" : prev === "desc" ? null : "asc"
    );
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAll = () => {
    setSelectedIds((prev) =>
      prev.length === sortedRows.length ? [] : sortedRows.map((row) => row.id)
    );
  };

  const columns: DataTableColumn<EditorialSpecimenRow>[] = [
    {
      key: "title",
      header: "عنوان المادة",
      sortable: true,
      cell: (row) => (
        <span className="font-medium text-ink-primary">{row.title}</span>
      ),
    },
    {
      key: "type",
      header: "النوع",
      cell: (row) => <Badge variant="contentType" articleType={row.type} />,
    },
    {
      key: "axis",
      header: "المحور",
      cell: (row) => <Badge variant="axis">{row.axis}</Badge>,
    },
    {
      key: "status",
      header: "الحالة",
      cell: (row) => <Badge variant="status" status={row.status} />,
    },
    {
      key: "readingMinutes",
      header: "الدقائق",
      sortable: true,
      numeric: true,
      cell: (row) => <span>{row.readingMinutes}</span>,
    },
    {
      key: "updatedAt",
      header: "آخر تعديل",
      sortable: true,
      numeric: true,
      cell: (row) => (
        <span className="text-ink-secondary">{row.updatedAt}</span>
      ),
    },
  ];

  return (
    <div className="space-y-16">
      {/* Controls & Forms */}
      <section aria-labelledby="controls-heading" className="space-y-8">
        <div className="space-y-2">
          <h2
            id="controls-heading"
            className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary"
          >
            الأزرار والحقول والشارات
          </h2>
          <p className="text-[length:var(--text-meta)] text-ink-secondary">
            إجراء رئيسي واحد في كل سياق، وحقول بتسميات ظاهرة أعلى الحقل، وحالات
            مدعومة بالأيقونة والنص معاً.
          </p>
        </div>

        {/* Button Variants */}
        <div className="space-y-6 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-6">
          <div className="space-y-3">
            <h3 className="text-[length:var(--text-h3)] font-semibold text-ink-primary">
              أحجام وأنماط الأزرار
            </h3>
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                size="public"
                data-button-role="public"
                loading={isLoadingDemo}
                onClick={() => {
                  setIsLoadingDemo(true);
                  window.setTimeout(() => {
                    setIsLoadingDemo(false);
                    pushToast({
                      message: "تم الحفظ",
                      tone: "calm",
                    });
                  }, 900);
                }}
              >
                احفظ المسودة
              </Button>

              <Button
                variant="secondary"
                size="public"
                data-button-role="public"
                onClick={() =>
                  pushToast({
                    message: "تم النشر",
                    tone: "calm",
                    actionLabel: "تراجع",
                    onAction: () =>
                      pushToast({
                        message: "تم التراجع عن النشر",
                        tone: "neutral",
                      }),
                  })
                }
              >
                انشر المقال
              </Button>

              <Button
                variant="ghost"
                size="public"
                data-button-role="public"
                icon={<RotateCcw size={16} strokeWidth={1.5} aria-hidden="true" />}
              >
                معاينة
              </Button>

              <Button
                variant="danger"
                size="public"
                data-button-role="public"
                onClick={() => setModalOpen(true)}
              >
                أرشفة المادة
              </Button>

              <Button
                variant="link"
                size="public"
                data-button-role="public"
                icon={<ExternalLink size={15} strokeWidth={1.5} aria-hidden="true" />}
              >
                السياسة التحريرية
              </Button>

              <Button
                variant="secondary"
                size="public"
                data-button-role="public"
                disabled
                disabledReason="استكمل قائمة التحقق قبل إرسال المادة للمراجعة"
              >
                أرسل للمراجعة
              </Button>
            </div>
          </div>

          <div className="border-t border-border-hairline pt-4">
            <p className="mb-3 text-[length:var(--text-caption)] font-medium text-ink-muted">
              أزرار لوحة المحرر (<bdi>Operate</bdi>) — ارتفاع <bdi>36px</bdi> و <bdi>32px</bdi>
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" size="studio">
                إجراء اللوحة
              </Button>
              <Button variant="secondary" size="studio">
                تصفية
              </Button>
              <Button variant="ghost" size="compact">
                إجراء مضغوط
              </Button>
            </div>
          </div>
        </div>

        {/* Form Controls */}
        <div className="grid grid-cols-1 gap-6 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-6 md:grid-cols-2">
          <FormField
            htmlFor="specimen-title"
            label="عنوان المادة"
            required
            hint="عنوان واضح يكشف سؤال المادة أو نتيجتها دون مبالغة"
          >
            <Input
              id="specimen-title"
              value={titleValue}
              onChange={(e) => setTitleValue(e.target.value)}
              aria-describedby={getFieldDescribedBy("specimen-title", {
                hint: "عنوان واضح",
              })}
            />
          </FormField>

          <FormField
            htmlFor="specimen-axis"
            label="المحور التحريري"
            required
          >
            <Select
              id="specimen-axis"
              value={axisValue}
              onChange={(e) => setAxisValue(e.target.value)}
            >
              <option value="causes">الأسباب</option>
              <option value="risks">المخاطر</option>
              <option value="solutions">الحلول</option>
            </Select>
          </FormField>

          <FormField
            htmlFor="specimen-source-url"
            label="رابط المصدر الموثق"
            hint="يُكتب من اليسار لليمين مع محاذاة يمينية مريحة"
            error={urlError}
          >
            <Input
              id="specimen-source-url"
              latinAlign
              type="url"
              placeholder="https://example.org/study"
              value={urlValue}
              hasError={Boolean(urlError)}
              onChange={(e) => setUrlValue(e.target.value)}
              onBlur={() => setUrlTouched(true)}
              aria-describedby={getFieldDescribedBy("specimen-source-url", {
                hint: "hint",
                error: urlError,
              })}
            />
          </FormField>

          <FormField
            htmlFor="specimen-summary"
            label="ملخص المادة"
            hint="سطران يوضحان جوهر القضية"
          >
            <Textarea
              id="specimen-summary"
              rows={3}
              value={summaryValue}
              onChange={(e) => setSummaryValue(e.target.value)}
              aria-describedby={getFieldDescribedBy("specimen-summary", {
                hint: "hint",
              })}
            />
          </FormField>
        </div>

        {/* Badges */}
        <div className="space-y-5 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-6">
          <div className="space-y-2.5">
            <h3 className="text-[length:var(--text-meta)] font-semibold text-ink-secondary">
              شارات أنواع المحتوى
            </h3>
            <div className="flex flex-wrap gap-2">
              <Badge variant="contentType" articleType="news" />
              <Badge variant="contentType" articleType="article" />
              <Badge variant="contentType" articleType="investigation" />
              <Badge variant="contentType" articleType="interview" />
              <Badge variant="contentType" articleType="story" />
              <Badge variant="contentType" articleType="data_report" />
            </div>
          </div>

          <div className="space-y-2.5 border-t border-border-hairline pt-4">
            <h3 className="text-[length:var(--text-meta)] font-semibold text-ink-secondary">
              شارات دورة الحالات (أيقونة + نص صريح)
            </h3>
            <div className="flex flex-wrap gap-2">
              <Badge variant="status" status="pitch" />
              <Badge variant="status" status="draft" />
              <Badge variant="status" status="in_review" />
              <Badge variant="status" status="changes_requested" />
              <Badge variant="status" status="ready" />
              <Badge variant="status" status="scheduled" />
              <Badge variant="status" status="published" />
              <Badge variant="status" status="archived" />
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Privacy YouTube Facade, Modal & Toast */}
      <section aria-labelledby="interactive-heading" className="space-y-8">
        <div className="space-y-2">
          <h2
            id="interactive-heading"
            className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary"
          >
            واجهة الفيديو الخصوصية والحوار والإشعارات
          </h2>
          <p className="text-[length:var(--text-meta)] text-ink-secondary">
            لا تُحمَّل أي سكريبتات أو إطارات من يوتيوب قبل نقر القارئ على زر
            التشغيل.
          </p>
        </div>

        <div className="mx-auto max-w-[var(--measure-article-max)]">
          <YouTubeFacade
            urlOrId="https://www.youtube.com/watch?v=M7lc1UVf-VE"
            title="عيّنة تصميمية: تجربة تشغيل الفيديو الخصوصي داخل المقال"
            caption="يظهر هذا الغلاف الخفيف أولاً دون استهلاك بيانات، ويُحمَّل إطار youtube-nocookie عند النقر فقط"
            credit="عيّنة تقنية — YouTube Click-to-Load"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            size="public"
            data-testid="open-modal-trigger"
            onClick={() => setModalOpen(true)}
          >
            افتح نافذة التأكيد
          </Button>

          <Button
            variant="secondary"
            size="public"
            data-testid="trigger-toast-button"
            icon={<Check size={16} strokeWidth={1.75} aria-hidden="true" />}
            onClick={() =>
              pushToast({
                message: "تم الحفظ",
                tone: "calm",
                actionLabel: "تراجع",
                onAction: () =>
                  pushToast({
                    message: "تم التراجع عن التعديل",
                    tone: "warning",
                  }),
              })
            }
          >
            اعرض إشعار الحفظ
          </Button>
        </div>

        <Modal
          open={modalOpen}
          onOpenChange={setModalOpen}
          title="تأكيد أرشفة المادة"
          description="تُخفي الأرشفة المادة من الموقع العام مع إبقاء سجلها التاريخي محفوظاً."
          footer={
            <>
              <Button
                variant="secondary"
                size="public"
                onClick={() => setModalOpen(false)}
              >
                إلغاء
              </Button>
              <Button
                variant="danger"
                destructiveConfirm
                size="public"
                onClick={() => {
                  setModalOpen(false);
                  pushToast({
                    message: "تمت الأرشفة",
                    tone: "warning",
                    actionLabel: "تراجع",
                    onAction: () =>
                      pushToast({
                        message: "تمت استعادة المادة",
                        tone: "calm",
                      }),
                  });
                }}
              >
                تأكيد الأرشفة
              </Button>
            </>
          }
        >
          <p className="text-ink-secondary">
            يمكنك استعادة أي مادة مؤرشفة لاحقاً عبر رئيس التحرير دون فقدان
            المصادر أو سجل النسخ.
          </p>
        </Modal>
      </section>

      {/* Operate Mode DataTable & StateNotice */}
      <section aria-labelledby="operate-heading" className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="operate-heading"
              className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary"
            >
              جدول غرفة الأخبار وحالات الفراغ والخطأ
            </h2>
            <p className="text-[length:var(--text-meta)] text-ink-secondary">
              عيّنة تصميمية لوضع التشغيل (<bdi>Operate</bdi>) بصفوف ارتفاعها 48px
              وأرقام متراصّة (<bdi>tabular-nums</bdi>).
            </p>
          </div>

          <Button
            variant="secondary"
            size="public"
            onClick={() => setShowEmptyTable((prev) => !prev)}
          >
            {showEmptyTable ? "أظهر المواد التجريبية" : "عاين حالة القائمة الفارغة"}
          </Button>
        </div>

        <DataTable
          caption="قائمة مواد عيّنة تصميمية"
          columns={columns}
          rows={sortedRows}
          getRowId={(row) => row.id}
          sortKey={sortKey}
          sortDirection={sortDirection}
          onSortChange={handleSort}
          selectable
          selectedIds={selectedIds}
          onToggleRow={toggleRow}
          onToggleAll={toggleAll}
          emptyTitle="لا مسودات بعد"
          emptyDescription="ابدأ بمادة جديدة ليظهر فريق التحرير مسوداته هنا."
          emptyActionLabel="أظهر المواد التجريبية"
          onEmptyAction={() => setShowEmptyTable(false)}
        />

        <StateNotice
          variant="error"
          title="تعذّر تحميل المسودات"
          description="تحقق من الاتصال بالشبكة ثم أعد المحاولة لاستعادة عرض غرفة الأخبار."
          actionLabel="أعد المحاولة"
          onAction={() =>
            pushToast({
              message: "تم تحديث الحالة",
              tone: "calm",
            })
          }
        />
      </section>
    </div>
  );
}

export function DesignShowcaseClient() {
  return (
    <ToastProvider>
      <InteractiveShowcaseInner />
    </ToastProvider>
  );
}
