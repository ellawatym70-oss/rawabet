"use client";

import { useState } from "react";
import Image from "next/image";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import {
  ArrowLeft,
  BookMarked,
  Clock,
  ExternalLink,
  FileText,
  FlaskConical,
  MessageSquareCheck,
  Pencil,
  Trash2,
} from "lucide-react";
import {
  Badge,
  type EditorialArticleType,
} from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { SectionDivider } from "@/components/ui/SectionDivider";
import { YouTubeFacade } from "@/components/ui/YouTubeFacade";
import {
  CALLOUT_VARIANT_META,
  type CalloutVariant,
  type TimelineEntryDraft,
} from "@/lib/editorial/types";
import { EditorialChartView, type ChartDataRow } from "./EditorialChartView";
import { EditEditorialImageModal } from "./NewsroomBlockModals";

export function EditorialImageNodeView({
  node,
  deleteNode,
  updateAttributes,
  editor,
}: NodeViewProps) {
  const [editOpen, setEditOpen] = useState(false);

  const src = String(node.attrs.src ?? "");
  const alt = String(node.attrs.alt ?? "");
  const caption = String(node.attrs.caption ?? "");
  const credit = String(node.attrs.credit ?? "");
  const layout: "standard" | "wide" =
    node.attrs.layout === "wide" ? "wide" : "standard";
  const focalX =
    typeof node.attrs.focalX === "number" ? node.attrs.focalX : 0.5;
  const focalY =
    typeof node.attrs.focalY === "number" ? node.attrs.focalY : 0.5;

  return (
    <NodeViewWrapper className="my-6" contentEditable={false}>
      <figure
        className={`relative overflow-hidden rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-3 ${
          layout === "wide" ? "md:-mx-4" : ""
        }`}
      >
        {editor.isEditable ? (
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[length:var(--text-caption)] font-medium text-ink-secondary">
              صورة تحريرية · {layout === "wide" ? "عرض عريض" : "عرض قياسي"}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="secondary"
                size="compact"
                onClick={() => setEditOpen(true)}
                icon={<Pencil size={13} strokeWidth={1.5} aria-hidden="true" />}
              >
                تعديل بيانات الصورة
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="compact"
                onClick={deleteNode}
                aria-label="إزالة كتلة الصورة"
                icon={<Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />}
              >
                إزالة
              </Button>
            </div>
          </div>
        ) : null}

        {src ? (
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-media)] bg-surface-canvas">
            <Image
              src={src}
              alt={alt || "صورة تحريرية"}
              fill
              sizes="(max-width: 768px) 100vw, 680px"
              className="object-cover"
              style={{
                objectPosition: `${Math.round(focalX * 100)}% ${Math.round(focalY * 100)}%`,
              }}
            />
          </div>
        ) : null}

        {caption || credit || alt ? (
          <figcaption className="mt-2.5 space-y-1 text-[length:var(--text-caption)] leading-[var(--leading-caption)]">
            {caption ? (
              <p className="text-ink-primary">{caption}</p>
            ) : alt ? (
              <p className="text-ink-secondary">{alt}</p>
            ) : null}
            {credit ? (
              <p className="text-ink-muted">المصدر / تصوير: {credit}</p>
            ) : null}
          </figcaption>
        ) : null}
      </figure>

      <EditEditorialImageModal
        key={`img-edit-${editOpen ? `${alt}:${caption}:${credit}:${layout}` : "closed"}`}
        open={editOpen}
        onOpenChange={setEditOpen}
        initialAlt={alt}
        initialCaption={caption}
        initialCredit={credit}
        initialLayout={layout}
        onSave={(next) => {
          updateAttributes(next);
        }}
      />
    </NodeViewWrapper>
  );
}

export function ChapterBreakNodeView({
  node,
  deleteNode,
  editor,
}: NodeViewProps) {
  const label = String(node.attrs.label ?? "");
  const title = String(node.attrs.title ?? "");

  return (
    <NodeViewWrapper className="my-7" contentEditable={false}>
      <div className="rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-4">
        {editor.isEditable ? (
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-border-hairline pb-1.5">
            <span className="text-[length:var(--text-caption)] font-medium text-ink-muted">
              فاصل فصل تحريري
            </span>
            <Button
              type="button"
              variant="ghost"
              size="compact"
              onClick={deleteNode}
              aria-label="إزالة الفاصل الفصلي"
              icon={<Trash2 size={13} strokeWidth={1.5} aria-hidden="true" />}
            />
          </div>
        ) : null}
        {label ? (
          <p className="text-[length:var(--text-caption)] font-semibold text-accent-primary">
            {label}
          </p>
        ) : null}
        <p className="font-article text-[length:var(--text-h2)] font-bold leading-[var(--leading-h2)] text-ink-primary">
          {title}
        </p>
      </div>
    </NodeViewWrapper>
  );
}

function CalloutVariantIcon({ variant }: { variant: CalloutVariant }) {
  switch (variant) {
    case "methodology":
      return <FlaskConical size={14} strokeWidth={1.75} aria-hidden="true" />;
    case "evidence":
      return <FileText size={14} strokeWidth={1.75} aria-hidden="true" />;
    case "right_of_reply":
      return (
        <MessageSquareCheck size={14} strokeWidth={1.75} aria-hidden="true" />
      );
    default:
      return <BookMarked size={14} strokeWidth={1.75} aria-hidden="true" />;
  }
}

export function CalloutBoxNodeView({
  node,
  deleteNode,
  editor,
}: NodeViewProps) {
  const rawVariant = String(node.attrs.variant ?? "context") as CalloutVariant;
  const variant: CalloutVariant =
    rawVariant in CALLOUT_VARIANT_META ? rawVariant : "context";
  const title = String(node.attrs.title ?? "");
  const body = String(node.attrs.body ?? "");
  const sourceLabel = String(node.attrs.sourceLabel ?? "");
  const sourceUrl = String(node.attrs.sourceUrl ?? "");

  return (
    <NodeViewWrapper className="my-6" contentEditable={false}>
      <aside className="rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline pb-2">
          <span className="inline-flex items-center gap-1.5 text-[length:var(--text-caption)] font-semibold text-accent-primary">
            <CalloutVariantIcon variant={variant} />
            <span>{CALLOUT_VARIANT_META[variant].label}</span>
          </span>
          {editor.isEditable ? (
            <Button
              type="button"
              variant="ghost"
              size="compact"
              onClick={deleteNode}
              aria-label="إزالة الصندوق الصحفي"
              icon={<Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />}
            >
              إزالة
            </Button>
          ) : null}
        </div>

        <h4 className="text-[length:var(--text-h3)] font-semibold text-ink-primary">
          {title}
        </h4>
        <p className="mt-2 whitespace-pre-wrap text-[length:var(--text-meta)] leading-[var(--leading-meta)] text-ink-secondary">
          {body}
        </p>

        {sourceLabel ? (
          <p className="mt-3 text-[length:var(--text-caption)] text-ink-muted">
            المرجع:{" "}
            {sourceUrl ? (
              <a
                href={sourceUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="text-accent-primary underline underline-offset-4"
              >
                {sourceLabel}
              </a>
            ) : (
              sourceLabel
            )}
          </p>
        ) : null}
      </aside>
    </NodeViewWrapper>
  );
}

export function TimelineNodeView({
  node,
  deleteNode,
  editor,
}: NodeViewProps) {
  const title = String(node.attrs.title ?? "التسلسل الزمني");
  const items = Array.isArray(node.attrs.items)
    ? (node.attrs.items as TimelineEntryDraft[])
    : [];

  return (
    <NodeViewWrapper className="my-6" contentEditable={false}>
      <section className="rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5">
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-border-hairline pb-2">
          <div className="flex items-center gap-2 text-[length:var(--text-ui)] font-semibold text-ink-primary">
            <Clock size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>{title}</span>
          </div>
          {editor.isEditable ? (
            <Button
              type="button"
              variant="ghost"
              size="compact"
              onClick={deleteNode}
              aria-label="إزالة الخط الزمني"
              icon={<Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />}
            >
              إزالة
            </Button>
          ) : null}
        </div>

        <ol className="space-y-4 border-s border-border-control ps-4">
          {items.map((item, idx) => (
            <li key={idx} className="space-y-1">
              {item.date ? (
                <p className="text-[length:var(--text-caption)] font-semibold text-accent-primary [font-variant-numeric:tabular-nums]">
                  {item.date}
                </p>
              ) : null}
              {item.heading ? (
                <p className="text-[length:var(--text-meta)] font-semibold text-ink-primary">
                  {item.heading}
                </p>
              ) : null}
              {item.detail ? (
                <p className="text-[length:var(--text-caption)] text-ink-secondary">
                  {item.detail}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      </section>
    </NodeViewWrapper>
  );
}

export function DataChartNodeView({
  node,
  deleteNode,
  editor,
}: NodeViewProps) {
  const title = String(node.attrs.title ?? "");
  const chartType = node.attrs.chartType === "line" ? "line" : "bar";
  const unit = String(node.attrs.unit ?? "");
  const sourceName = String(node.attrs.sourceName ?? "");
  const sourceUrl = String(node.attrs.sourceUrl ?? "");
  const rows = Array.isArray(node.attrs.rows)
    ? (node.attrs.rows as ChartDataRow[])
    : [];

  return (
    <NodeViewWrapper className="my-6" contentEditable={false}>
      <div className="space-y-2">
        {editor.isEditable ? (
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-[length:var(--text-caption)] font-medium text-ink-secondary">
              رسم بياني بجدول بديل
            </span>
            <Button
              type="button"
              variant="ghost"
              size="compact"
              onClick={deleteNode}
              aria-label="إزالة الرسم البياني"
              icon={<Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />}
            >
              إزالة
            </Button>
          </div>
        ) : null}

        <EditorialChartView
          title={title}
          chartType={chartType}
          unit={unit}
          sourceName={sourceName}
          sourceUrl={sourceUrl}
          rows={rows}
        />
      </div>
    </NodeViewWrapper>
  );
}

export function RelatedArticleNodeView({
  node,
  deleteNode,
  editor,
}: NodeViewProps) {
  const title = String(node.attrs.title ?? "");
  const type = String(node.attrs.type ?? "article") as EditorialArticleType;

  return (
    <NodeViewWrapper className="my-6" contentEditable={false}>
      <aside className="rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[length:var(--text-caption)] font-semibold text-accent-primary">
                اقرأ أيضاً في روابط
              </span>
              <Badge variant="contentType" articleType={type} />
            </div>
            <p className="flex items-center gap-2 font-article text-[length:var(--text-h3)] font-bold text-ink-primary">
              <span>{title}</span>
              <ArrowLeft
                size={15}
                strokeWidth={1.5}
                className="shrink-0 text-ink-muted"
                aria-hidden="true"
              />
            </p>
          </div>

          {editor.isEditable ? (
            <Button
              type="button"
              variant="ghost"
              size="compact"
              onClick={deleteNode}
              aria-label="إزالة الإحالة"
              icon={<Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />}
            />
          ) : null}
        </div>
      </aside>
    </NodeViewWrapper>
  );
}

export function YouTubeNodeView({
  node,
  deleteNode,
  editor,
}: NodeViewProps) {
  const videoId = String(node.attrs.videoId ?? "");
  const title = String(node.attrs.title ?? "مقطع فيديو من يوتيوب");
  const caption = String(node.attrs.caption ?? "");

  return (
    <NodeViewWrapper className="my-6" contentEditable={false}>
      <div className="rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-3">
        {editor.isEditable ? (
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[length:var(--text-caption)] font-medium text-ink-secondary">
              فيديو يوتيوب مضمّن (<bdi dir="ltr">{videoId}</bdi>)
            </span>
            <Button
              type="button"
              variant="ghost"
              size="compact"
              onClick={deleteNode}
              aria-label="إزالة كتلة الفيديو"
              icon={<Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />}
            >
              إزالة
            </Button>
          </div>
        ) : null}

        <YouTubeFacade urlOrId={videoId} title={title} caption={caption} />
      </div>
    </NodeViewWrapper>
  );
}

export function PullStatNodeView({
  node,
  deleteNode,
  editor,
}: NodeViewProps) {
  const value = String(node.attrs.value ?? "");
  const label = String(node.attrs.label ?? "");
  const sourceName = String(node.attrs.sourceName ?? "");
  const sourceUrl = String(node.attrs.sourceUrl ?? "");

  return (
    <NodeViewWrapper className="my-6" contentEditable={false}>
      <aside className="rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5">
        {editor.isEditable ? (
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-border-hairline pb-2">
            <span className="text-[length:var(--text-caption)] font-medium text-ink-secondary">
              رقم موثّق بمصدر
            </span>
            <Button
              type="button"
              variant="ghost"
              size="compact"
              onClick={deleteNode}
              aria-label="إزالة كتلة الرقم"
              icon={<Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />}
            >
              إزالة
            </Button>
          </div>
        ) : null}

        <p className="font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-accent-primary [font-variant-numeric:tabular-nums]">
          <bdi>{value}</bdi>
        </p>
        <p className="mt-1.5 text-[length:var(--text-ui)] font-medium text-ink-primary">
          {label}
        </p>
        {sourceName ? (
          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[length:var(--text-caption)] text-ink-secondary">
            <span>المصدر:</span>
            {sourceUrl ? (
              <a
                href={sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-accent-primary underline underline-offset-4"
              >
                <span>{sourceName}</span>
                <ExternalLink size={12} strokeWidth={1.5} aria-hidden="true" />
              </a>
            ) : (
              <span className="font-medium text-ink-primary">{sourceName}</span>
            )}
          </p>
        ) : null}
      </aside>
    </NodeViewWrapper>
  );
}

export function QANodeView({ node, deleteNode, editor }: NodeViewProps) {
  const speaker = String(node.attrs.speaker ?? "");
  const question = String(node.attrs.question ?? "");
  const answer = String(node.attrs.answer ?? "");

  return (
    <NodeViewWrapper className="my-6" contentEditable={false}>
      <div className="space-y-3 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-5">
        {editor.isEditable ? (
          <div className="flex items-center justify-between gap-2 border-b border-border-hairline pb-2">
            <span className="text-[length:var(--text-caption)] font-medium text-ink-secondary">
              كتلة سؤال وجواب
            </span>
            <Button
              type="button"
              variant="ghost"
              size="compact"
              onClick={deleteNode}
              aria-label="إزالة كتلة سؤال وجواب"
              icon={<Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />}
            >
              إزالة
            </Button>
          </div>
        ) : null}

        <div className="space-y-1">
          <p className="font-sans text-[length:var(--text-ui)] font-semibold text-ink-primary">
            <span className="text-accent-primary">س: </span>
            {question}
          </p>
        </div>

        <div className="space-y-1 border-t border-border-hairline pt-3">
          {speaker ? (
            <p className="text-[length:var(--text-caption)] font-medium text-ink-secondary">
              {speaker}
            </p>
          ) : null}
          <p className="font-article text-[length:var(--text-article)] leading-[var(--leading-article)] text-ink-primary">
            <span className="font-sans text-[length:var(--text-meta)] font-semibold text-accent-calm">
              ج:{" "}
            </span>
            {answer}
          </p>
        </div>
      </div>
    </NodeViewWrapper>
  );
}

export function EditorialDividerNodeView({
  deleteNode,
  editor,
}: NodeViewProps) {
  return (
    <NodeViewWrapper className="my-6" contentEditable={false}>
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <SectionDivider className="my-2" />
        </div>
        {editor.isEditable ? (
          <Button
            type="button"
            variant="ghost"
            size="compact"
            onClick={deleteNode}
            aria-label="إزالة الفاصل"
            icon={<Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />}
          />
        ) : null}
      </div>
    </NodeViewWrapper>
  );
}
