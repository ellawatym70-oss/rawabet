"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Plus, Search, Trash2 } from "lucide-react";
import {
  Badge,
  type EditorialArticleStatus,
  type EditorialArticleType,
} from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import {
  CALLOUT_VARIANT_META,
  type CalloutVariant,
  type TimelineEntryDraft,
} from "@/lib/editorial/types";

export { CALLOUT_VARIANT_META, type CalloutVariant, type TimelineEntryDraft };

function sanitizeOptionalHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function EditEditorialImageModal({
  open,
  onOpenChange,
  initialAlt,
  initialCaption,
  initialCredit,
  initialLayout,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialAlt: string;
  initialCaption: string;
  initialCredit: string;
  initialLayout: "standard" | "wide";
  onSave: (attrs: {
    alt: string;
    caption: string;
    credit: string;
    layout: "standard" | "wide";
  }) => void;
}) {
  const [alt, setAlt] = useState(initialAlt);
  const [caption, setCaption] = useState(initialCaption);
  const [credit, setCredit] = useState(initialCredit);
  const [layout, setLayout] = useState<"standard" | "wide">(initialLayout);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!alt.trim()) {
      setError("الوصف البديل (Alt Text) إلزامي لإتاحة الوصول.");
      return;
    }
    onSave({
      alt: alt.trim(),
      caption: caption.trim(),
      credit: credit.trim(),
      layout,
    });
    onOpenChange(false);
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="تعديل بيانات الصورة داخل المادة"
      description="أضف تعليقاً تحريرياً واضحاً واسم المصوّر أو المصدر واختر عرض الصورة."
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          htmlFor="img-edit-alt"
          label="الوصف البديل (Alt Text)"
          required
          error={error ?? undefined}
        >
          <Input
            id="img-edit-alt"
            density="studio"
            value={alt}
            onChange={(e) => {
              setAlt(e.target.value);
              if (error) setError(null);
            }}
          />
        </FormField>

        <FormField
          htmlFor="img-edit-caption"
          label="التعليق أسفل الصورة (Caption)"
        >
          <Textarea
            id="img-edit-caption"
            density="studio"
            rows={2}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="شرح تحريري موجز لما يظهر في اللقطة وسياقها."
          />
        </FormField>

        <FormField
          htmlFor="img-edit-credit"
          label="المصدر / تصوير (Credit)"
        >
          <Input
            id="img-edit-credit"
            density="studio"
            value={credit}
            onChange={(e) => setCredit(e.target.value)}
            placeholder="مثال: عدسة روابط / أرشيف الوكالة"
          />
        </FormField>

        <FormField htmlFor="img-edit-layout" label="عرض الصورة داخل المقال">
          <Select
            id="img-edit-layout"
            density="studio"
            value={layout}
            onChange={(e) =>
              setLayout(e.target.value === "wide" ? "wide" : "standard")
            }
          >
            <option value="standard">قياسي (عرض عمود القراءة)</option>
            <option value="wide">عريض (Wide — للتحقيقات والقصص المصوّرة)</option>
          </Select>
        </FormField>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            size="studio"
            onClick={() => onOpenChange(false)}
          >
            إلغاء
          </Button>
          <Button type="submit" variant="primary" size="studio">
            حفظ بيانات الصورة
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function ChapterBreakInsertModal({
  open,
  onOpenChange,
  onInsert,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsert: (attrs: { label: string; title: string }) => void;
}) {
  const [label, setLabel] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("أدخل عنوان الفصل أو المشهد.");
      return;
    }
    onInsert({ label: label.trim(), title: title.trim() });
    setLabel("");
    setTitle("");
    setError(null);
    onOpenChange(false);
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="إدراج فاصل فصل أو مشهد"
      description="ينظّم الفصول الطويلة في التحقيقات واليوميات ويظهر في فهرس المعاينة."
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          htmlFor="chapter-label-input"
          label="وسم الفصل (اختياري)"
        >
          <Input
            id="chapter-label-input"
            density="studio"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="مثال: الفصل الأول أو اليوم الثالث"
          />
        </FormField>

        <FormField
          htmlFor="chapter-title-input"
          label="عنوان الفصل"
          required
          error={error ?? undefined}
        >
          <Input
            id="chapter-title-input"
            density="studio"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="مثال: كيف تتحول الإشعارات إلى عادة يومية؟"
          />
        </FormField>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            size="studio"
            onClick={() => onOpenChange(false)}
          >
            إلغاء
          </Button>
          <Button type="submit" variant="primary" size="studio">
            إدراج الفصل
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function CalloutBoxInsertModal({
  open,
  onOpenChange,
  onInsert,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsert: (attrs: {
    variant: CalloutVariant;
    title: string;
    body: string;
    sourceLabel: string;
    sourceUrl: string;
  }) => void;
}) {
  const [variant, setVariant] = useState<CalloutVariant>("context");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sourceLabel, setSourceLabel] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      setError("أدخل عنوان الصندوق ومحتواه.");
      return;
    }
    const safeUrl = sanitizeOptionalHttpUrl(sourceUrl);
    if (safeUrl === null) {
      setError("صيغة رابط المرجع غير صالحة (يجب أن تبدأ بـ https:// أو http://).");
      return;
    }
    onInsert({
      variant,
      title: title.trim(),
      body: body.trim(),
      sourceLabel: sourceLabel.trim(),
      sourceUrl: safeUrl,
    });
    setVariant("context");
    setTitle("");
    setBody("");
    setSourceLabel("");
    setSourceUrl("");
    setError(null);
    onOpenChange(false);
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="إدراج صندوق صحفي مخصص"
      description="لإبراز السياق أو المنهجية أو الوثيقة أو حق الرد داخل القراءة."
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField htmlFor="callout-variant" label="نوع الصندوق">
          <Select
            id="callout-variant"
            density="studio"
            value={variant}
            onChange={(e) => setVariant(e.target.value as CalloutVariant)}
          >
            {(Object.keys(CALLOUT_VARIANT_META) as CalloutVariant[]).map((k) => (
              <option key={k} value={k}>
                {CALLOUT_VARIANT_META[k].label} —{" "}
                {CALLOUT_VARIANT_META[k].description}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField
          htmlFor="callout-title"
          label="العنوان"
          required
          error={error ?? undefined}
        >
          <Input
            id="callout-title"
            density="studio"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="مثال: كيف فحصنا التطبيقات؟ أو رد الشركة المعنية"
          />
        </FormField>

        <FormField htmlFor="callout-body" label="النص" required>
          <Textarea
            id="callout-body"
            density="studio"
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="التفاصيل الواضحة والمختصرة داخل الصندوق..."
          />
        </FormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField htmlFor="callout-src-label" label="المرجع (اختياري)">
            <Input
              id="callout-src-label"
              density="studio"
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
              placeholder="مثال: رد رسمي بتاريخ 14 أكتوبر"
            />
          </FormField>
          <FormField htmlFor="callout-src-url" label="رابط المرجع (اختياري)">
            <Input
              id="callout-src-url"
              latinAlign
              density="studio"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://..."
            />
          </FormField>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            size="studio"
            onClick={() => onOpenChange(false)}
          >
            إلغاء
          </Button>
          <Button type="submit" variant="primary" size="studio">
            إدراج الصندوق
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function TimelineInsertModal({
  open,
  onOpenChange,
  onInsert,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsert: (attrs: { title: string; items: TimelineEntryDraft[] }) => void;
}) {
  const [title, setTitle] = useState("");
  const [items, setItems] = useState<TimelineEntryDraft[]>([
    { date: "", heading: "", detail: "" },
  ]);
  const [error, setError] = useState<string | null>(null);

  function updateItem(idx: number, patch: Partial<TimelineEntryDraft>) {
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, ...patch } : it))
    );
  }

  function moveItem(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [removed] = copy.splice(idx, 1);
    if (!removed) return;
    copy.splice(target, 0, removed);
    setItems(copy);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const valid = items
      .map((it) => ({
        date: it.date.trim(),
        heading: it.heading.trim(),
        detail: it.detail.trim(),
      }))
      .filter((it) => it.heading.length > 0 || it.date.length > 0);

    if (valid.length === 0) {
      setError("أضف محطة زمنية واحدة على الأقل.");
      return;
    }

    onInsert({ title: title.trim() || "التسلسل الزمني", items: valid });
    setTitle("");
    setItems([{ date: "", heading: "", detail: "" }]);
    setError(null);
    onOpenChange(false);
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="إدراج خط زمني (Timeline)"
      description="رتّب المحطات الزمنية للأحداث أو اليوميات بتسلسل واضح."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          htmlFor="tl-title"
          label="عنوان الخط الزمني"
          error={error ?? undefined}
        >
          <Input
            id="tl-title"
            density="studio"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="مثال: تطور خصائص الجذب الرقمي (2016–2026)"
          />
        </FormField>

        <div className="space-y-3">
          {items.map((item, idx) => (
            <div
              key={idx}
              className="space-y-2 rounded-[var(--radius-control)] border border-border-hairline bg-surface-subtle p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[length:var(--text-caption)] font-semibold text-ink-secondary">
                  محطة #{idx + 1}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="compact"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, -1)}
                    aria-label="تحريك لأعلى"
                    icon={<ArrowUp size={13} aria-hidden="true" />}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="compact"
                    disabled={idx === items.length - 1}
                    onClick={() => moveItem(idx, 1)}
                    aria-label="تحريك لأسفل"
                    icon={<ArrowDown size={13} aria-hidden="true" />}
                  />
                  {items.length > 1 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="compact"
                      onClick={() =>
                        setItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="حذف المحطة"
                      icon={<Trash2 size={13} aria-hidden="true" />}
                    />
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <Input
                  density="studio"
                  value={item.date}
                  onChange={(e) => updateItem(idx, { date: e.target.value })}
                  placeholder="التاريخ / اليوم (مثلاً: 2024)"
                  aria-label="التاريخ"
                />
                <Input
                  density="studio"
                  value={item.heading}
                  onChange={(e) => updateItem(idx, { heading: e.target.value })}
                  placeholder="عنوان الحدث"
                  className="sm:col-span-2"
                  aria-label="عنوان الحدث"
                />
              </div>
              <Textarea
                density="studio"
                rows={2}
                value={item.detail}
                onChange={(e) => updateItem(idx, { detail: e.target.value })}
                placeholder="وصف موجز للحدث أو الأثر..."
                aria-label="التفصيل"
              />
            </div>
          ))}

          <Button
            type="button"
            variant="secondary"
            size="compact"
            onClick={() =>
              setItems((prev) => [...prev, { date: "", heading: "", detail: "" }])
            }
            icon={<Plus size={14} aria-hidden="true" />}
          >
            إضافة محطة زمنية
          </Button>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            size="studio"
            onClick={() => onOpenChange(false)}
          >
            إلغاء
          </Button>
          <Button type="submit" variant="primary" size="studio">
            إدراج الخط الزمني
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function DataChartInsertModal({
  open,
  onOpenChange,
  onInsert,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsert: (attrs: {
    title: string;
    chartType: "bar" | "line";
    unit: string;
    sourceName: string;
    sourceUrl: string;
    rows: Array<{ label: string; value: number }>;
  }) => void;
}) {
  const [title, setTitle] = useState("");
  const [chartType, setChartType] = useState<"bar" | "line">("bar");
  const [unit, setUnit] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [rows, setRows] = useState<Array<{ label: string; value: string }>>([
    { label: "", value: "" },
    { label: "", value: "" },
  ]);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !sourceName.trim()) {
      setError("أدخل عنوان الرسم واسم المصدر الموثق.");
      return;
    }

    const parsedRows = rows
      .map((r) => ({
        label: r.label.trim(),
        value: Number(r.value.trim()),
      }))
      .filter((r) => r.label.length > 0 && Number.isFinite(r.value));

    if (parsedRows.length < 2) {
      setError("أدخل صفّي بيانات رقميين صالحين على الأقل.");
      return;
    }

    const safeUrl = sanitizeOptionalHttpUrl(sourceUrl);
    if (safeUrl === null) {
      setError("صيغة رابط المصدر غير صالحة.");
      return;
    }

    onInsert({
      title: title.trim(),
      chartType,
      unit: unit.trim(),
      sourceName: sourceName.trim(),
      sourceUrl: safeUrl,
      rows: parsedRows,
    });
    setTitle("");
    setUnit("");
    setSourceName("");
    setSourceUrl("");
    setRows([
      { label: "", value: "" },
      { label: "", value: "" },
    ]);
    setError(null);
    onOpenChange(false);
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="إدراج رسم بياني + جدول بديل"
      description="يُولّد رسماً بيانياً نظيفاً مع زر تبديل لجدول البيانات وإلزامية إسناد المصدر."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormField
            htmlFor="chart-title-input"
            label="عنوان الرسم"
            required
            error={error ?? undefined}
            className="sm:col-span-2"
          >
            <Input
              id="chart-title-input"
              density="studio"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="مثال: متوسط الاستخدام اليومي للشاشات حسب الفئة"
            />
          </FormField>

          <FormField htmlFor="chart-type-select" label="نمط الرسم">
            <Select
              id="chart-type-select"
              density="studio"
              value={chartType}
              onChange={(e) =>
                setChartType(e.target.value === "line" ? "line" : "bar")
              }
            >
              <option value="bar">أعمدة (Bar)</option>
              <option value="line">خطي (Line)</option>
            </Select>
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormField htmlFor="chart-unit" label="الوحدة (اختيارية)">
            <Input
              id="chart-unit"
              density="studio"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="مثال: ساعة / %"
            />
          </FormField>
          <FormField htmlFor="chart-source-name" label="اسم المصدر" required>
            <Input
              id="chart-source-name"
              density="studio"
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              placeholder="الجهة المصدرية"
            />
          </FormField>
          <FormField htmlFor="chart-source-url" label="رابط المصدر (اختياري)">
            <Input
              id="chart-source-url"
              latinAlign
              density="studio"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://..."
            />
          </FormField>
        </div>

        <div className="space-y-2 border-t border-border-hairline pt-3">
          <p className="text-[length:var(--text-caption)] font-semibold text-ink-secondary">
            صفوف البيانات
          </p>
          {rows.map((r, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <Input
                density="studio"
                value={r.label}
                onChange={(e) =>
                  setRows((prev) =>
                    prev.map((row, i) =>
                      i === idx ? { ...row, label: e.target.value } : row
                    )
                  )
                }
                placeholder={`تسمية #${idx + 1} (مثال: 2024)`}
                aria-label="تسمية الصف"
              />
              <Input
                density="studio"
                type="number"
                step="any"
                latinAlign
                value={r.value}
                onChange={(e) =>
                  setRows((prev) =>
                    prev.map((row, i) =>
                      i === idx ? { ...row, value: e.target.value } : row
                    )
                  )
                }
                placeholder="القيمة"
                className="max-w-[140px]"
                aria-label="القيمة الرقمية"
              />
              {rows.length > 2 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="compact"
                  onClick={() =>
                    setRows((prev) => prev.filter((_, i) => i !== idx))
                  }
                  aria-label="حذف الصف"
                  icon={<Trash2 size={14} aria-hidden="true" />}
                />
              ) : null}
            </div>
          ))}
          <Button
            type="button"
            variant="secondary"
            size="compact"
            onClick={() => setRows((prev) => [...prev, { label: "", value: "" }])}
            icon={<Plus size={14} aria-hidden="true" />}
          >
            إضافة صف بيانات
          </Button>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            size="studio"
            onClick={() => onOpenChange(false)}
          >
            إلغاء
          </Button>
          <Button type="submit" variant="primary" size="studio">
            إدراج الرسم البياني
          </Button>
        </div>
      </form>
    </Modal>
  );
}

interface LookupArticleItem {
  id: string;
  slug: string;
  title: string;
  type: EditorialArticleType;
  status: EditorialArticleStatus;
}

export function RelatedArticleInsertModal({
  open,
  onOpenChange,
  excludeArticleId,
  onInsert,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  excludeArticleId?: string | null;
  onInsert: (attrs: {
    articleId: string;
    slug: string;
    title: string;
    type: EditorialArticleType;
  }) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LookupArticleItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        if (excludeArticleId) params.set("excludeId", excludeArticleId);
        const res = await fetch(
          `/api/studio/articles/lookup?${params.toString()}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = (await res.json()) as { articles?: LookupArticleItem[] };
          setResults(data.articles ?? []);
        }
      } catch {
        // Ignore abort
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [open, query, excludeArticleId]);

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="إدراج إحالة: اقرأ أيضاً في روابط"
      description="ابحث عن مادة منشورة أو قيد الإعداد لإحالة القارئ إليها داخل المتن."
      size="md"
    >
      <div className="space-y-4">
        <div className="relative">
          <Search
            size={15}
            strokeWidth={1.5}
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink-muted"
          />
          <Input
            density="studio"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث بعنوان المادة..."
            className="ps-9"
          />
        </div>

        <div className="max-h-72 space-y-2 overflow-y-auto">
          {loading ? (
            <p className="py-6 text-center text-[length:var(--text-caption)] text-ink-muted">
              جاري البحث…
            </p>
          ) : results.length === 0 ? (
            <p className="py-6 text-center text-[length:var(--text-caption)] text-ink-muted">
              لا توجد مواد مطابقة بعد.
            </p>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onInsert({
                    articleId: item.id,
                    slug: item.slug,
                    title: item.title,
                    type: item.type,
                  });
                  onOpenChange(false);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-[var(--radius-control)] border border-border-hairline bg-surface-subtle p-3 text-start transition-colors duration-[var(--motion-fast)] hover:border-accent-primary"
              >
                <div className="min-w-0 space-y-1">
                  <p className="truncate text-[length:var(--text-meta)] font-medium text-ink-primary">
                    {item.title}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="contentType" articleType={item.type} />
                    <Badge variant="status" status={item.status} />
                  </div>
                </div>
                <span className="shrink-0 text-[length:var(--text-caption)] font-medium text-accent-primary">
                  إدراج
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}

export function GlossaryTermInsertModal({
  open,
  onOpenChange,
  initialTerm = "",
  onInsert,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTerm?: string;
  onInsert: (attrs: { term: string; explanation: string }) => void;
}) {
  const [term, setTerm] = useState(initialTerm);
  const [explanation, setExplanation] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!term.trim() || !explanation.trim()) {
      setError("أدخل المصطلح وشرحه الموجز معاً.");
      return;
    }
    onInsert({ term: term.trim(), explanation: explanation.trim() });
    setTerm("");
    setExplanation("");
    setError(null);
    onOpenChange(false);
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="إدراج شرح مصطلح داخل المتن"
      description="يظهر المصطلح بخط منقّط هادئ يفتح شرحاً فوريّاً للقارئ دون مغادرة المقال."
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          htmlFor="glossary-term-input"
          label="المصطلح داخل الجملة"
          required
        >
          <Input
            id="glossary-term-input"
            density="studio"
            value={term}
            onChange={(e) => {
              setTerm(e.target.value);
              if (error) setError(null);
            }}
            placeholder="مثال: اقتصاد الانتباه"
          />
        </FormField>

        <FormField
          htmlFor="glossary-explanation-input"
          label="الشرح التحريري الموجز"
          required
          error={error ?? undefined}
        >
          <Textarea
            id="glossary-explanation-input"
            density="studio"
            rows={3}
            value={explanation}
            onChange={(e) => {
              setExplanation(e.target.value);
              if (error) setError(null);
            }}
            placeholder="شرح واضح ومختصر يقرأه غير المتخصص بسهولة..."
          />
        </FormField>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            size="studio"
            onClick={() => onOpenChange(false)}
          >
            إلغاء
          </Button>
          <Button type="submit" variant="primary" size="studio">
            إدراج المصطلح
          </Button>
        </div>
      </form>
    </Modal>
  );
}
