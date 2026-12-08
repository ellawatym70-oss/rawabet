"use client";

import { useState } from "react";
import Image from "next/image";
import { Image as ImageIcon } from "lucide-react";
import {
  ARTICLE_TYPE_META,
  type EditorialArticleType,
} from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import type {
  ArticleSubtype,
  ArticleTypeData,
  StoryFormat,
} from "@/lib/editorial/types";
import { MediaPickerModal } from "../MediaPickerModal";

export interface TypeFieldsSectionProps {
  type: EditorialArticleType;
  typeData: ArticleTypeData;
  editable: boolean;
  onChangeTypeData: (patch: Partial<ArticleTypeData>) => void;
}

export function TypeFieldsSection({
  type,
  typeData,
  editable,
  onChangeTypeData,
}: TypeFieldsSectionProps) {
  const [guestPickerOpen, setGuestPickerOpen] = useState(false);

  return (
    <div className="space-y-3 border-t border-border-hairline pt-4">
      <p className="text-[length:var(--text-meta)] font-semibold text-ink-primary">
        حقول {ARTICLE_TYPE_META[type].label} المخصّصة
      </p>

      {type === "news" ? (
        <>
          <FormField htmlFor="td-location" label="خط المكان (Dateline)">
            <Input
              id="td-location"
              density="studio"
              disabled={!editable}
              value={typeData.location ?? ""}
              onChange={(e) => onChangeTypeData({ location: e.target.value })}
              placeholder="مثال: القاهرة · عمّان · متابعة خاصة"
            />
          </FormField>
          <FormField htmlFor="td-source-name" label="المصدر المباشر للخبر">
            <Input
              id="td-source-name"
              density="studio"
              disabled={!editable}
              value={typeData.source_name ?? ""}
              onChange={(e) => onChangeTypeData({ source_name: e.target.value })}
              placeholder="الجهة الرسمية أو التقرير الأصلي"
            />
          </FormField>
          <FormField htmlFor="td-update-note" label="ملاحظة آخر تحديث (اختياري)">
            <Input
              id="td-update-note"
              density="studio"
              disabled={!editable}
              value={typeData.update_note ?? ""}
              onChange={(e) => onChangeTypeData({ update_note: e.target.value })}
              placeholder="مثال: أضيف رد الجهة الرقابية"
            />
          </FormField>
        </>
      ) : null}

      {type === "article" ? (
        <>
          <FormField htmlFor="td-article-subtype" label="تصنيف المقال">
            <Select
              id="td-article-subtype"
              density="studio"
              disabled={!editable}
              value={typeData.article_subtype ?? ""}
              onChange={(e) =>
                onChangeTypeData({
                  article_subtype: e.target.value as ArticleSubtype | "",
                })
              }
            >
              <option value="">تحليل تحريري عام</option>
              <option value="analysis">تحليل</option>
              <option value="opinion">مقال رأي</option>
              <option value="study_review">قراءة في دراسة</option>
              <option value="cultural_critique">نقد ثقافي واجتماعي</option>
            </Select>
          </FormField>
          <label className="flex cursor-pointer items-center gap-2 text-[length:var(--text-caption)] text-ink-primary">
            <input
              type="checkbox"
              disabled={!editable}
              checked={Boolean(typeData.show_opinion_disclaimer)}
              onChange={(e) =>
                onChangeTypeData({ show_opinion_disclaimer: e.target.checked })
              }
              className="h-4 w-4 accent-accent-primary"
            />
            <span>إظهار تنويه الرأي الشخصي أسفل الرأس</span>
          </label>
        </>
      ) : null}

      {type === "investigation" ? (
        <>
          <FormField htmlFor="td-question" label="سؤال التحقيق">
            <Input
              id="td-question"
              density="studio"
              disabled={!editable}
              value={typeData.question ?? ""}
              onChange={(e) => onChangeTypeData({ question: e.target.value })}
              placeholder="السؤال المركزي الذي يتقصاه التحقيق"
            />
          </FormField>
          <FormField htmlFor="td-methodology" label="المنهجية (كيف حققنا؟)">
            <Textarea
              id="td-methodology"
              density="studio"
              rows={3}
              disabled={!editable}
              value={typeData.methodology ?? ""}
              onChange={(e) => onChangeTypeData({ methodology: e.target.value })}
              placeholder="وصف مصادر الفحص والأدوات وفترة التحقق..."
            />
          </FormField>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField htmlFor="td-started-at" label="تاريخ بدء التحقيق">
              <Input
                id="td-started-at"
                type="date"
                density="studio"
                disabled={!editable}
                value={typeData.started_at ?? ""}
                onChange={(e) =>
                  onChangeTypeData({ started_at: e.target.value })
                }
              />
            </FormField>
            <FormField htmlFor="td-reply-status" label="حالة حق الرد">
              <Input
                id="td-reply-status"
                density="studio"
                disabled={!editable}
                value={typeData.right_of_reply_status ?? ""}
                onChange={(e) =>
                  onChangeTypeData({ right_of_reply_status: e.target.value })
                }
                placeholder="مثال: استلمنا رداً رسمياً / لم يُرد خلال 7 أيام"
              />
            </FormField>
          </div>
        </>
      ) : null}

      {type === "interview" ? (
        <>
          <FormField htmlFor="td-guest-name" label="اسم الضيف">
            <Input
              id="td-guest-name"
              density="studio"
              disabled={!editable}
              value={typeData.guest_name ?? ""}
              onChange={(e) => onChangeTypeData({ guest_name: e.target.value })}
            />
          </FormField>
          <FormField htmlFor="td-guest-role" label="الصفة / المنصب">
            <Input
              id="td-guest-role"
              density="studio"
              disabled={!editable}
              value={typeData.guest_role ?? ""}
              onChange={(e) => onChangeTypeData({ guest_role: e.target.value })}
            />
          </FormField>
          <FormField htmlFor="td-guest-bio" label="نبذة الضيف">
            <Textarea
              id="td-guest-bio"
              density="studio"
              rows={2}
              disabled={!editable}
              value={typeData.guest_bio ?? ""}
              onChange={(e) => onChangeTypeData({ guest_bio: e.target.value })}
            />
          </FormField>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-border-hairline bg-surface-subtle p-3">
            <div className="flex items-center gap-3">
              {typeData.guest_media_url ? (
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-[var(--radius-media)] bg-surface-canvas">
                  <Image
                    src={typeData.guest_media_url}
                    alt={typeData.guest_name || "صورة الضيف"}
                    fill
                    sizes="48px"
                    className="object-cover"
                  />
                </div>
              ) : null}
              <div className="text-[length:var(--text-caption)]">
                <p className="font-medium text-ink-primary">صورة الضيف</p>
                <p className="text-ink-muted">
                  {typeData.guest_media_url ? "تم تعيين الصورة" : "اختيارية من المكتبة"}
                </p>
              </div>
            </div>
            {editable ? (
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="compact"
                  onClick={() => setGuestPickerOpen(true)}
                  icon={
                    <ImageIcon size={13} strokeWidth={1.5} aria-hidden="true" />
                  }
                >
                  {typeData.guest_media_url ? "تغيير" : "اختيار"}
                </Button>
                {typeData.guest_media_url ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="compact"
                    onClick={() =>
                      onChangeTypeData({
                        guest_media_id: "",
                        guest_media_url: "",
                      })
                    }
                  >
                    إزالة
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>

          <FormField htmlFor="td-interview-date" label="تاريخ الحوار">
            <Input
              id="td-interview-date"
              type="date"
              density="studio"
              disabled={!editable}
              value={typeData.interview_date ?? ""}
              onChange={(e) =>
                onChangeTypeData({ interview_date: e.target.value })
              }
            />
          </FormField>
          <FormField htmlFor="td-lead-quote" label="اقتباس افتتاحي بارز">
            <Textarea
              id="td-lead-quote"
              density="studio"
              rows={2}
              disabled={!editable}
              value={typeData.lead_quote ?? ""}
              onChange={(e) => onChangeTypeData({ lead_quote: e.target.value })}
              placeholder="أبرز جملة قيلت في الحوار"
            />
          </FormField>

          <MediaPickerModal
            open={guestPickerOpen}
            onOpenChange={setGuestPickerOpen}
            selectedMediaId={typeData.guest_media_id || null}
            title="اختيار صورة الضيف"
            onSelect={({ asset, publicUrl }) =>
              onChangeTypeData({
                guest_media_id: asset.id,
                guest_media_url: publicUrl,
              })
            }
          />
        </>
      ) : null}

      {type === "story" ? (
        <>
          <FormField htmlFor="td-story-format" label="نمط السرد">
            <Select
              id="td-story-format"
              density="studio"
              disabled={!editable}
              value={typeData.story_format ?? ""}
              onChange={(e) =>
                onChangeTypeData({
                  story_format: e.target.value as StoryFormat | "",
                })
              }
            >
              <option value="">قصة إنسانية</option>
              <option value="human_story">قصة إنسانية</option>
              <option value="experiment">تجربة واقعية</option>
              <option value="diary">يوميات</option>
              <option value="portrait">بورتريه شخصي</option>
            </Select>
          </FormField>
          <FormField htmlFor="td-narrator" label="الراوي / الشخصية">
            <Input
              id="td-narrator"
              density="studio"
              disabled={!editable}
              value={typeData.narrator ?? ""}
              onChange={(e) => onChangeTypeData({ narrator: e.target.value })}
            />
          </FormField>
          <FormField htmlFor="td-duration" label="المدة الزمنية">
            <Input
              id="td-duration"
              density="studio"
              disabled={!editable}
              value={typeData.duration ?? ""}
              onChange={(e) => onChangeTypeData({ duration: e.target.value })}
              placeholder="مثال: 7 أيام دون هاتف ذكي"
            />
          </FormField>
          <label className="flex cursor-pointer items-center gap-2 text-[length:var(--text-caption)] text-ink-primary">
            <input
              type="checkbox"
              disabled={!editable}
              checked={Boolean(typeData.privacy_names_changed)}
              onChange={(e) =>
                onChangeTypeData({ privacy_names_changed: e.target.checked })
              }
              className="h-4 w-4 accent-accent-primary"
            />
            <span>إظهار تنويه حماية الخصوصية (تغيير الأسماء)</span>
          </label>
        </>
      ) : null}

      {type === "data_report" ? (
        <>
          <FormField htmlFor="td-data-source" label="المصدر الرئيسي للتقرير" required>
            <Input
              id="td-data-source"
              density="studio"
              disabled={!editable}
              value={typeData.data_source ?? ""}
              onChange={(e) => onChangeTypeData({ data_source: e.target.value })}
            />
          </FormField>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField htmlFor="td-collected-at" label="الفترة التي يغطيها التقرير (اختيارية)">
              <Input
                id="td-collected-at"
                placeholder="مثال: يناير إلى مارس ٢٠٢٦"
                density="studio"
                disabled={!editable}
                value={typeData.collected_at ?? ""}
                onChange={(e) =>
                  onChangeTypeData({ collected_at: e.target.value })
                }
              />
            </FormField>
            <FormField htmlFor="td-sample-size" label="حجم العينة (اختياري)">
              <Input
                id="td-sample-size"
                density="studio"
                disabled={!editable}
                value={typeData.sample_size ?? ""}
                onChange={(e) =>
                  onChangeTypeData({ sample_size: e.target.value })
                }
                placeholder="مثال: 3,400 طالب ثانوي"
              />
            </FormField>
          </div>
          <FormField htmlFor="td-dataset-url" label="رابط المصدر أو البيانات (اختياري)">
            <Input
              id="td-dataset-url"
              latinAlign
              density="studio"
              disabled={!editable}
              value={typeData.dataset_url ?? ""}
              onChange={(e) => onChangeTypeData({ dataset_url: e.target.value })}
              placeholder="https://..."
            />
          </FormField>
          <FormField htmlFor="td-data-method" label="المنهجية وحدود التقرير (اختيارية)">
            <Textarea
              id="td-data-method"
              density="studio"
              rows={2}
              disabled={!editable}
              value={typeData.methodology_note ?? ""}
              onChange={(e) =>
                onChangeTypeData({ methodology_note: e.target.value })
              }
            />
          </FormField>
        </>
      ) : null}
    </div>
  );
}
