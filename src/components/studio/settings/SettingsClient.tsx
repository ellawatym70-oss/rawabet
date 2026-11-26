"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { updateSiteSettingsAction } from "@/app/studio/settings/actions";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";

export interface SettingsClientProps {
  initialSiteNameAr: string;
  initialSiteNameEn: string;
  initialTaglineAr: string;
  initialArticleNumerals: "arabic_indic" | "western";
  initialStudioNumerals: "western" | "arabic_indic";
}

export function SettingsClient({
  initialSiteNameAr,
  initialSiteNameEn,
  initialTaglineAr,
  initialArticleNumerals,
  initialStudioNumerals,
}: SettingsClientProps) {
  const router = useRouter();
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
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
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary">
          إعدادات المنصة
        </h1>
        <p className="text-[length:var(--text-meta)] text-ink-secondary">
          التحكم بالهوية النصية العامة وسياسة عرض الأرقام بين واجهة القراءة ولوحة التحرير.
        </p>
      </div>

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
    </div>
  );
}
