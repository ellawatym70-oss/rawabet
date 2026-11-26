"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { extractYouTubeVideoId } from "@/lib/youtube";

export function YouTubeInsertModal({
  open,
  onOpenChange,
  onInsert,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsert: (attrs: { videoId: string; title: string; caption: string }) => void;
}) {
  const [urlInput, setUrlInput] = useState("");
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const videoId = extractYouTubeVideoId(urlInput);
    if (!videoId) {
      setError(
        "الرابط المدخل ليس رابط يوتيوب صالحاً. أدخل رابط watch أو youtu.be أو shorts صحيحاً."
      );
      return;
    }
    if (!title.trim()) {
      setError("أدخل عنواناً واضحاً للفيديو لقرّاء الموقع وبرامج قراءة الشاشة.");
      return;
    }

    onInsert({
      videoId,
      title: title.trim(),
      caption: caption.trim(),
    });
    setUrlInput("");
    setTitle("");
    setCaption("");
    setError(null);
    onOpenChange(false);
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="إدراج فيديو يوتيوب"
      description="يُحفظ معرّف الفيديو فقط ويعمل بواجهة Click-to-Load الخصوصية دون استهلاك من التخزين."
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          htmlFor="yt-url-input"
          label="رابط فيديو يوتيوب"
          required
          error={error ?? undefined}
        >
          <Input
            id="yt-url-input"
            latinAlign
            density="studio"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              if (error) setError(null);
            }}
            placeholder="https://www.youtube.com/watch?v=..."
          />
        </FormField>

        <FormField htmlFor="yt-title-input" label="عنوان الفيديو بالعربية" required>
          <Input
            id="yt-title-input"
            density="studio"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="مثال: شهادة باحث حول تصميم الإشعارات"
          />
        </FormField>

        <FormField htmlFor="yt-caption-input" label="تعليق توضيحي (اختياري)">
          <Input
            id="yt-caption-input"
            density="studio"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="سياق المقطع ضمن المادة"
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
            إدراج الفيديو
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function PullStatInsertModal({
  open,
  onOpenChange,
  onInsert,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsert: (attrs: {
    value: string;
    label: string;
    sourceName: string;
    sourceUrl: string;
  }) => void;
}) {
  const [value, setValue] = useState("");
  const [label, setLabel] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!value.trim() || !label.trim() || !sourceName.trim()) {
      setError("أدخل الرقم ووصفه واسم المصدر الموثق.");
      return;
    }

    let safeUrl = "";
    if (sourceUrl.trim()) {
      try {
        const parsed = new URL(sourceUrl.trim());
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
          setError("رابط المصدر يجب أن يبدأ بـ https:// أو http://.");
          return;
        }
        safeUrl = parsed.toString();
      } catch {
        setError("صيغة رابط المصدر غير صالحة.");
        return;
      }
    }

    onInsert({
      value: value.trim(),
      label: label.trim(),
      sourceName: sourceName.trim(),
      sourceUrl: safeUrl,
    });
    setValue("");
    setLabel("");
    setSourceName("");
    setSourceUrl("");
    setError(null);
    onOpenChange(false);
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="إدراج رقم موثّق بمصدر"
      description="كتلة إبراز لإحصائية أو حقيقة رقمية مع نسبها الصريح لمصدرها."
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          htmlFor="stat-value"
          label="القيمة الرقمية أو النسبة"
          required
          error={error ?? undefined}
        >
          <Input
            id="stat-value"
            density="studio"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError(null);
            }}
            placeholder="مثال: 68% أو 4.5 ساعات"
          />
        </FormField>

        <FormField htmlFor="stat-label" label="دلالة الرقم" required>
          <Input
            id="stat-label"
            density="studio"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="مثال: نسبة المراهقين الذين يتفقدون هواتفهم خلال 5 دقائق من الاستيقاظ"
          />
        </FormField>

        <FormField htmlFor="stat-source-name" label="اسم المصدر الموثق" required>
          <Input
            id="stat-source-name"
            density="studio"
            value={sourceName}
            onChange={(e) => setSourceName(e.target.value)}
            placeholder="مثال: تقرير منظمة الصحة العالمية (2025)"
          />
        </FormField>

        <FormField htmlFor="stat-source-url" label="رابط المصدر (اختياري)">
          <Input
            id="stat-source-url"
            latinAlign
            density="studio"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://..."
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
            إدراج الرقم
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function QAInsertModal({
  open,
  onOpenChange,
  onInsert,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsert: (attrs: {
    speaker: string;
    question: string;
    answer: string;
  }) => void;
}) {
  const [question, setQuestion] = useState("");
  const [speaker, setSpeaker] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!question.trim() || !answer.trim()) {
      setError("نص السؤال والإجابة مطلوبان لإدراج الكتلة.");
      return;
    }

    onInsert({
      speaker: speaker.trim(),
      question: question.trim(),
      answer: answer.trim(),
    });
    setQuestion("");
    setSpeaker("");
    setAnswer("");
    setError(null);
    onOpenChange(false);
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="إدراج كتلة سؤال وجواب"
      description="مخصصة للحوارات والأسئلة المنهجية داخل التحقيقات."
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          htmlFor="qa-question"
          label="السؤال"
          required
          error={error ?? undefined}
        >
          <Input
            id="qa-question"
            density="studio"
            value={question}
            onChange={(e) => {
              setQuestion(e.target.value);
              if (error) setError(null);
            }}
            placeholder="اكتب السؤال الصحفي هنا"
          />
        </FormField>

        <FormField htmlFor="qa-speaker" label="اسم المتحدث / الضيف (اختياري)">
          <Input
            id="qa-speaker"
            density="studio"
            value={speaker}
            onChange={(e) => setSpeaker(e.target.value)}
            placeholder="مثال: د. سارة المنصور"
          />
        </FormField>

        <FormField htmlFor="qa-answer" label="الإجابة" required>
          <Textarea
            id="qa-answer"
            density="studio"
            rows={4}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="اكتب نص الإجابة الموثّق"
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
            إدراج الكتلة
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function LinkInsertModal({
  open,
  onOpenChange,
  initialUrl,
  onApply,
  onRemove,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialUrl: string;
  onApply: (url: string) => void;
  onRemove: () => void;
}) {
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      onRemove();
      onOpenChange(false);
      return;
    }

    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        setError("الرابط يجب أن يبدأ بـ https:// أو http://.");
        return;
      }
      onApply(parsed.toString());
      setError(null);
      onOpenChange(false);
    } catch {
      setError("أدخل رابطاً صالحاً (https://...).");
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="إضافة أو تعديل رابط"
      description="الروابط المسموحة تبدأ بـ https:// أو http:// فقط."
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          htmlFor="tiptap-link-url"
          label="الرابط"
          error={error ?? undefined}
        >
          <Input
            id="tiptap-link-url"
            latinAlign
            density="studio"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (error) setError(null);
            }}
            placeholder="https://example.org"
          />
        </FormField>

        <div className="flex flex-wrap justify-end gap-2">
          {initialUrl ? (
            <Button
              type="button"
              variant="danger"
              size="studio"
              onClick={() => {
                onRemove();
                onOpenChange(false);
              }}
            >
              إزالة الرابط
            </Button>
          ) : null}
          <Button
            type="button"
            variant="secondary"
            size="studio"
            onClick={() => onOpenChange(false)}
          >
            إلغاء
          </Button>
          <Button type="submit" variant="primary" size="studio">
            تطبيق الرابط
          </Button>
        </div>
      </form>
    </Modal>
  );
}
