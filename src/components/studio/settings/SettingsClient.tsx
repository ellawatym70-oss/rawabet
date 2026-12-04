"use client";

import { useRefreshBrowserData } from "@/components/ui/BrowserData";

import { useState } from "react";
import Link from "next/link";
import { Database, Save, Sparkles, Trash2 } from "lucide-react";
import {
  purgeDemoEditorialContentAction,
  seedDemoEditorialContentAction,
  updateSiteSettingsAction,
} from "@/app/studio/settings/actions";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { StateNotice } from "@/components/ui/StateNotice";
import { useToast } from "@/components/ui/Toast";

export interface SettingsClientProps {
  canEditSiteSettings: boolean;
  initialSiteNameAr: string;
  initialSiteNameEn: string;
  initialTaglineAr: string;
  initialArticleNumerals: "arabic_indic" | "western";
  initialStudioNumerals: "western" | "arabic_indic";
  demoArticlesCount: number;
  demoCollectionsCount: number;
  demoMediaCount: number;
}

function formatWesternCount(value: number): string {
  return new Intl.NumberFormat("ar-EG-u-nu-latn").format(value);
}

export function SettingsClient({
  canEditSiteSettings,
  initialSiteNameAr,
  initialSiteNameEn,
  initialTaglineAr,
  initialArticleNumerals,
  initialStudioNumerals,
  demoArticlesCount,
  demoCollectionsCount,
  demoMediaCount,
}: SettingsClientProps) {
  const refresh = useRefreshBrowserData();
  const { pushToast } = useToast();

  const [siteNameAr, setSiteNameAr] = useState(initialSiteNameAr);
  const [siteNameEn, setSiteNameEn] = useState(initialSiteNameEn);
  const [taglineAr, setTaglineAr] = useState(initialTaglineAr);
  const [articleNumerals, setArticleNumerals] = useState<
    "arabic_indic" | "western"
  >(initialArticleNumerals);
  const [studioNumerals, setStudioNumerals] = useState<
    "western" | "arabic_indic"
  >(initialStudioNumerals);
  const [saving, setSaving] = useState(false);

  const [seedingDemo, setSeedingDemo] = useState(false);
  const [purgingDemo, setPurgingDemo] = useState(false);
  const [purgeConfirmOpen, setPurgeConfirmOpen] = useState(false);

  const totalDemoCount =
    demoArticlesCount + demoCollectionsCount + demoMediaCount;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canEditSiteSettings) return;
    setSaving(true);
    try {
      const res = await updateSiteSettingsAction({
        siteNameAr,
        siteNameEn,
        taglineAr,
        articleNumerals,
        studioNumerals,
      });
      if (!res.ok) {
        pushToast({
          message: res.error ?? "تعذّر حفظ الإعدادات.",
          tone: "danger",
        });
        return;
      }
      pushToast({ message: "تم حفظ إعدادات المنصة العامة.", tone: "calm" });
      refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleSeedDemo() {
    setSeedingDemo(true);
    try {
      const res = await seedDemoEditorialContentAction();
      refresh();
      if (!res.ok) {
        pushToast({
          message: res.error ?? "تعذّر إضافة المحتوى التجريبي.",
          tone: "danger",
        });
        return;
      }
      pushToast({
        message: "محتوى المعاينة جاهز للعرض.",
        tone: "calm",
      });
    } finally {
      setSeedingDemo(false);
    }
  }

  async function handlePurgeDemo() {
    setPurgingDemo(true);
    try {
      const res = await purgeDemoEditorialContentAction();
      refresh();
      if (!res.ok) {
        pushToast({
          message: res.error ?? "تعذّر حذف البيانات التجريبية.",
          tone: "danger",
        });
        return;
      }
      setPurgeConfirmOpen(false);
      pushToast({
        message: `تم مسح جميع السجلات التجريبية (${res.purgedArticles ?? 0} مادة و${res.purgedCollections ?? 0} ملف).`,
        tone: "calm",
      });
    } finally {
      setPurgingDemo(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary">
          إعدادات المنصة
        </h1>
        <p className="text-[length:var(--text-meta)] text-ink-secondary">
          التحكم بالهوية النصية العامة وسياسة عرض الأرقام وإدارة بيانات المعاينة التجريبية.
        </p>
      </div>

      {/* Site Identity Form — Admin Only */}
      {canEditSiteSettings ? (
        <form
          onSubmit={handleSubmit}
          className="max-w-2xl space-y-5 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-5 md:p-6"
        >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField htmlFor="settings-name-ar" label="اسم المنصة (بالعربية)">
            <Input
              id="settings-name-ar"
              density="studio"
              required
              value={siteNameAr}
              onChange={(e) => setSiteNameAr(e.target.value)}
            />
          </FormField>

          <FormField htmlFor="settings-name-en" label="الاسم اللاتيني للمنصة">
            <Input
              id="settings-name-en"
              dir="ltr"
              density="studio"
              required
              value={siteNameEn}
              onChange={(e) => setSiteNameEn(e.target.value)}
            />
          </FormField>
        </div>

        <FormField htmlFor="settings-tagline" label="الشعار التحريري (Tagline)">
          <Input
            id="settings-tagline"
            density="studio"
            required
            value={taglineAr}
            onChange={(e) => setTaglineAr(e.target.value)}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 border-t border-border-hairline pt-4 sm:grid-cols-2">
          <FormField
            htmlFor="settings-article-numerals"
            label="أرقام نصوص القراءة (Read Mode)"
            hint="ينطبق على الجسد التحريري وأرقام الفقرات."
          >
            <Select
              id="settings-article-numerals"
              density="studio"
              value={articleNumerals}
              onChange={(e) =>
                setArticleNumerals(
                  e.target.value as "arabic_indic" | "western"
                )
              }
            >
              <option value="arabic_indic">أرقام عربية مشرقية (١٢٣)</option>
              <option value="western">أرقام عربية غربية (123)</option>
            </Select>
          </FormField>

          <FormField
            htmlFor="settings-studio-numerals"
            label="أرقام جداول غرفة التحرير (Operate)"
            hint="يُوصى بالأرقام المتراصفة في الجداول والمؤشرات."
          >
            <Select
              id="settings-studio-numerals"
              density="studio"
              value={studioNumerals}
              onChange={(e) =>
                setStudioNumerals(
                  e.target.value as "western" | "arabic_indic"
                )
              }
            >
              <option value="western">أرقام عربية غربية متراصفة (123)</option>
              <option value="arabic_indic">أرقام عربية مشرقية (١٢٣)</option>
            </Select>
          </FormField>
        </div>

        <div className="flex justify-end border-t border-border-hairline pt-4">
          <Button
            type="submit"
            variant="primary"
            size="studio"
            loading={saving}
            icon={<Save size={15} strokeWidth={1.75} aria-hidden="true" />}
          >
            حفظ الإعدادات
          </Button>
        </div>
      </form>
      ) : (
        <StateNotice
          variant="empty"
          title="تعديل الهوية النصية وسياسة الأرقام محصور بمدير النظام"
          description="بصفتك رئيس التحرير، يمكنك استخدام قسم «محتوى المعاينة التجريبي» أدناه لتعبئة نماذج القسم الستة أو حذفها قبل النشر الفعلي."
        />
      )}

      {/* 1-Click Demo Content Manager — Admin & Editor-in-Chief */}
      <section
        aria-labelledby="demo-manager-heading"
        className="max-w-2xl space-y-5 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-5 md:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Database
                size={18}
                strokeWidth={1.6}
                className="text-accent-primary"
                aria-hidden="true"
              />
              <h2
                id="demo-manager-heading"
                className="text-[length:var(--text-h3)] font-semibold text-ink-primary"
              >
                محتوى المعاينة التجريبي
              </h2>
            </div>
            <p className="text-[length:var(--text-meta)] text-ink-secondary">
              توليد 6 مواد نموذجية منشورة (خبر، تحقيق، مقال، حوار، قصة، تقرير بيانات) مع ملف خاص واحد موسومة بـ <bdi>is_demo = true</bdi> لاختبار القوالب دون التأثير على أي محتوى تحريري حقيقي.
            </p>
          </div>
        </div>

        {/* Live Counts Strip */}
        <div className="grid grid-cols-3 rounded-[var(--radius-control)] border border-border-hairline bg-surface-subtle">
          <div className="flex flex-col gap-0.5 border-e border-border-hairline p-3.5">
            <span className="text-[length:var(--text-caption)] text-ink-secondary">
              مواد تجريبية
            </span>
            <span className="text-[length:var(--text-h3)] font-semibold text-ink-primary [font-variant-numeric:tabular-nums]">
              {formatWesternCount(demoArticlesCount)}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 border-e border-border-hairline p-3.5">
            <span className="text-[length:var(--text-caption)] text-ink-secondary">
              ملفات تجريبية
            </span>
            <span className="text-[length:var(--text-h3)] font-semibold text-ink-primary [font-variant-numeric:tabular-nums]">
              {formatWesternCount(demoCollectionsCount)}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 p-3.5">
            <span className="text-[length:var(--text-caption)] text-ink-secondary">
              وسائط تجريبية
            </span>
            <span className="text-[length:var(--text-h3)] font-semibold text-ink-primary [font-variant-numeric:tabular-nums]">
              {formatWesternCount(demoMediaCount)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline pt-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="primary"
              size="studio"
              loading={seedingDemo}
              disabled={purgingDemo}
              onClick={handleSeedDemo}
              icon={<Sparkles size={15} strokeWidth={1.75} aria-hidden="true" />}
            >
              إضافة محتوى المعاينة التجريبي
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="studio"
              disabled={seedingDemo}
              loading={purgingDemo}
              onClick={() => setPurgeConfirmOpen(true)}
              icon={<Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />}
            >
              حذف جميع البيانات التجريبية فقط
            </Button>
          </div>

          {demoArticlesCount > 0 ? (
            <Link
              href="/studio/articles?demo=1"
              className="text-[length:var(--text-caption)] font-medium text-accent-primary hover:text-accent-primary-hover"
            >
              عرض المواد التجريبية ({formatWesternCount(demoArticlesCount)})
            </Link>
          ) : null}
        </div>
      </section>

      <Modal
        open={purgeConfirmOpen}
        onOpenChange={setPurgeConfirmOpen}
        title="تأكيد حذف البيانات التجريبية"
        description="سيتم حذف السجلات الموسومة بالوضع التجريبي فقط (is_demo = true) وفصلها عن خانات الصفحة الأولى، مع الإبقاء التام على كل مقالاتك ومصادرك وملفاتك الأصلية."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="studio"
              onClick={() => setPurgeConfirmOpen(false)}
            >
              إلغاء
            </Button>
            <Button
              type="button"
              variant="primary"
              size="studio"
              loading={purgingDemo}
              onClick={handlePurgeDemo}
            >
              تأكيد الحذف التجريبي
            </Button>
          </div>
        }
      >
        {totalDemoCount === 0 ? (
          <p className="text-[length:var(--text-meta)] text-ink-secondary">
            لا توجد سجلات معاينة. سيبحث النظام عن أغلفة معاينة متبقية في التخزين.
          </p>
        ) : <p className="text-[length:var(--text-meta)] text-ink-secondary">
          السجلات التي ستُحذف نهائياً:{" "}
          <strong className="text-ink-primary [font-variant-numeric:tabular-nums]">
            {formatWesternCount(demoArticlesCount)}
          </strong>{" "}
          مواد و{" "}
          <strong className="text-ink-primary [font-variant-numeric:tabular-nums]">
            {formatWesternCount(demoCollectionsCount)}
          </strong>{" "}
          ملف خاص و{" "}
          <strong className="text-ink-primary [font-variant-numeric:tabular-nums]">
            {formatWesternCount(demoMediaCount)}
          </strong>{" "}
          وسائط تجريبية.
        </p>}
      </Modal>
    </div>
  );
}
