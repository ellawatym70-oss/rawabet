"use client";

import Image from "next/image";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { ExternalLink, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { SectionDivider } from "@/components/ui/SectionDivider";
import { YouTubeFacade } from "@/components/ui/YouTubeFacade";

export function EditorialImageNodeView({
  node,
  deleteNode,
  editor,
}: NodeViewProps) {
  const src = String(node.attrs.src ?? "");
  const alt = String(node.attrs.alt ?? "");
  const caption = String(node.attrs.caption ?? "");
  const credit = String(node.attrs.credit ?? "");
  const focalX =
    typeof node.attrs.focalX === "number" ? node.attrs.focalX : 0.5;
  const focalY =
    typeof node.attrs.focalY === "number" ? node.attrs.focalY : 0.5;

  return (
    <NodeViewWrapper className="my-6" contentEditable={false}>
      <figure className="relative overflow-hidden rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-3">
        {editor.isEditable ? (
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[length:var(--text-caption)] font-medium text-ink-secondary">
              صورة تحريرية
            </span>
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
          <figcaption className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2 text-[length:var(--text-caption)] leading-[var(--leading-caption)]">
            <span className="text-ink-secondary">{caption || alt}</span>
            {credit ? <span className="text-ink-muted">{credit}</span> : null}
          </figcaption>
        ) : null}
      </figure>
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
