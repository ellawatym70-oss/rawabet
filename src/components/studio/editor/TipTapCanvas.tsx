"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { NodeSelection } from "@tiptap/pm/state";
import { EditorContent, useEditor } from "@tiptap/react";
import {
  BarChart2,
  Bold,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  MessageSquareQuote,
  Minus,
  Quote,
  Redo2,
  Undo2,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { MediaPickerModal } from "../MediaPickerModal";
import {
  LinkInsertModal,
  PullStatInsertModal,
  QAInsertModal,
  YouTubeInsertModal,
} from "./BlockInsertModals";
import { buildEditorialExtensions } from "./extensions";
import { cleanPastedHtml } from "./paste-cleaner";

export interface TipTapCanvasProps {
  initialContentJson: Record<string, unknown>;
  editable: boolean;
  onChangeJson: (json: Record<string, unknown>) => void;
}

interface SlashState {
  open: boolean;
  query: string;
  from: number;
  to: number;
  top: number;
  left: number;
}

interface SlashCommandItem {
  id: string;
  label: string;
  keywords: string;
  Icon: typeof Heading2;
  run: () => void;
}

export function TipTapCanvas({
  initialContentJson,
  editable,
  onChangeJson,
}: TipTapCanvasProps) {
  const extensions = useMemo(() => buildEditorialExtensions(), []);

  const [mediaModalOpen, setMediaModalOpen] = useState(false);
  const [youtubeModalOpen, setYoutubeModalOpen] = useState(false);
  const [statModalOpen, setStatModalOpen] = useState(false);
  const [qaModalOpen, setQaModalOpen] = useState(false);
  const [linkModalState, setLinkModalState] = useState<{
    open: boolean;
    initialUrl: string;
  }>({ open: false, initialUrl: "" });

  const [slashState, setSlashState] = useState<SlashState>({
    open: false,
    query: "",
    from: 0,
    to: 0,
    top: 120,
    left: 24,
  });
  const [selectedSlashIndex, setSelectedSlashIndex] = useState(0);
  const slashKeyHandlerRef = useRef<
    ((event: KeyboardEvent) => boolean) | null
  >(null);

  const editor = useEditor({
    extensions,
    content: initialContentJson,
    editable,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        dir: "rtl",
        lang: "ar",
        class: "rawabet-editor-prose focus:outline-none",
        "aria-label": "منطقة كتابة نص المادة",
      },
      transformPastedHTML: (html) => cleanPastedHtml(html),
      handleKeyDown: (_view, event) => {
        if (slashKeyHandlerRef.current) {
          return slashKeyHandlerRef.current(event);
        }
        return false;
      },
    },
    onUpdate: ({ editor: activeEditor }) => {
      // ProseMirror node.attrs uses Object.create(null), which React Server Action Flight
      // skips unless normalized into plain Object.prototype JSON objects.
      const plainJson = JSON.parse(
        JSON.stringify(activeEditor.getJSON())
      ) as Record<string, unknown>;
      onChangeJson(plainJson);

      if (!editable) return;
      const { state, view } = activeEditor;
      const { selection } = state;
      if (!selection.empty) {
        setSlashState((prev) => (prev.open ? { ...prev, open: false } : prev));
        return;
      }

      const $from = selection.$from;
      const textBefore = $from.parent.textBetween(
        0,
        $from.parentOffset,
        undefined,
        "\ufffc"
      );
      const match = /(?:^|\s)\/([^\s/]{0,24})$/.exec(textBefore);

      if (!match) {
        setSlashState((prev) => (prev.open ? { ...prev, open: false } : prev));
        return;
      }

      const query = match[1] ?? "";
      const slashOffsetInParent = $from.parentOffset - query.length - 1;
      const blockStart = $from.start();
      const from = blockStart + slashOffsetInParent;
      const to = selection.from;

      try {
        const coords = view.coordsAtPos(to);
        const viewportW =
          typeof window !== "undefined" ? window.innerWidth : 1024;
        const viewportH =
          typeof window !== "undefined" ? window.innerHeight : 768;
        const clampedLeft = Math.max(
          16,
          Math.min(coords.left - 120, viewportW - 296)
        );
        const clampedTop = Math.min(coords.bottom + 8, viewportH - 320);

        setSlashState({
          open: true,
          query,
          from,
          to,
          top: clampedTop,
          left: clampedLeft,
        });
        setSelectedSlashIndex(0);
      } catch {
        setSlashState((prev) => (prev.open ? { ...prev, open: false } : prev));
      }
    },
  });

  useEffect(() => {
    if (editor) {
      editor.setEditable(editable);
    }
  }, [editor, editable]);

  function clearSlashRangeAndRun(action: () => void) {
    if (!editor) return;
    if (slashState.open && slashState.to > slashState.from) {
      editor
        .chain()
        .focus()
        .deleteRange({ from: slashState.from, to: slashState.to })
        .run();
    }
    setSlashState((prev) => ({ ...prev, open: false }));
    action();
  }

  function insertBlockContent(nodePayload: Record<string, unknown>) {
    if (!editor) return;
    const { state } = editor;
    const { selection } = state;
    const isAtomSelection =
      selection instanceof NodeSelection ||
      selection.$from.parent.type.spec.atom === true;

    if (isAtomSelection) {
      const insertPos = Math.min(selection.to, state.doc.content.size);
      editor
        .chain()
        .focus()
        .insertContentAt(insertPos, [nodePayload, { type: "paragraph" }])
        .run();
      return;
    }

    editor
      .chain()
      .focus()
      .insertContent([nodePayload, { type: "paragraph" }])
      .run();
  }

  const allCommands: SlashCommandItem[] = [
    {
      id: "h2",
      label: "عنوان رئيسي (H2)",
      keywords: "عنوان h2 راس فقرة",
      Icon: Heading2,
      run: () => editor?.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      id: "h3",
      label: "عنوان فرعي (H3)",
      keywords: "عنوان فرعي h3",
      Icon: Heading3,
      run: () => editor?.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      id: "blockquote",
      label: "اقتباس بارز",
      keywords: "اقتباس مقولة quote",
      Icon: Quote,
      run: () => editor?.chain().focus().toggleBlockquote().run(),
    },
    {
      id: "bulletList",
      label: "قائمة نقطية",
      keywords: "قائمة نقط list",
      Icon: List,
      run: () => editor?.chain().focus().toggleBulletList().run(),
    },
    {
      id: "orderedList",
      label: "قائمة مرقّمة",
      keywords: "قائمة ارقام مرقمة ordered",
      Icon: ListOrdered,
      run: () => editor?.chain().focus().toggleOrderedList().run(),
    },
    {
      id: "image",
      label: "صورة من المكتبة",
      keywords: "صورة ميديا غلاف image",
      Icon: ImageIcon,
      run: () => setMediaModalOpen(true),
    },
    {
      id: "youtube",
      label: "فيديو يوتيوب (Zero-Egress)",
      keywords: "فيديو يوتيوب youtube مقطع",
      Icon: Video,
      run: () => setYoutubeModalOpen(true),
    },
    {
      id: "pullStat",
      label: "رقم مهم + مصدر",
      keywords: "رقم احصائية نسبة مصدر stat",
      Icon: BarChart2,
      run: () => setStatModalOpen(true),
    },
    {
      id: "qa",
      label: "سؤال وجواب (للحوارات)",
      keywords: "سؤال جواب حوار qa",
      Icon: MessageSquareQuote,
      run: () => setQaModalOpen(true),
    },
    {
      id: "divider",
      label: "فاصل تحريري",
      keywords: "فاصل خط divider",
      Icon: Minus,
      run: () =>
        editor?.chain().focus().insertContent({ type: "editorialDivider" }).run(),
    },
  ];

  const slashQuery = slashState.query.trim().toLowerCase();
  const filteredCommands = !slashQuery
    ? allCommands
    : allCommands.filter(
        (cmd) =>
          cmd.label.toLowerCase().includes(slashQuery) ||
          cmd.keywords.toLowerCase().includes(slashQuery) ||
          cmd.id.toLowerCase().includes(slashQuery)
      );

  useEffect(() => {
    slashKeyHandlerRef.current = (event: KeyboardEvent) => {
      if (!slashState.open || filteredCommands.length === 0) {
        return false;
      }

      if (event.key === "ArrowDown") {
        event.preventDefault();
        setSelectedSlashIndex((prev) => (prev + 1) % filteredCommands.length);
        return true;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        setSelectedSlashIndex(
          (prev) =>
            (prev - 1 + filteredCommands.length) % filteredCommands.length
        );
        return true;
      }

      if (event.key === "Enter") {
        event.preventDefault();
        const chosen =
          filteredCommands[selectedSlashIndex] ?? filteredCommands[0];
        if (chosen) {
          clearSlashRangeAndRun(chosen.run);
        }
        return true;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        setSlashState((prev) => ({ ...prev, open: false }));
        return true;
      }

      return false;
    };
  });

  if (!editor) {
    return (
      <div className="min-h-[420px] rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-6 text-[length:var(--text-meta)] text-ink-muted">
        جاري تهيئة محرر النصوص…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Formatting Toolbar */}
      {editable ? (
        <div
          role="toolbar"
          aria-label="أدوات تنسيق النص وإدراج الكتل"
          className="flex flex-wrap items-center gap-1 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-elevated p-2"
        >
          <Button
            type="button"
            variant={editor.isActive("bold") ? "primary" : "ghost"}
            size="compact"
            aria-pressed={editor.isActive("bold")}
            aria-label="نص عريض"
            onClick={() => editor.chain().focus().toggleBold().run()}
            icon={<Bold size={15} strokeWidth={1.75} aria-hidden="true" />}
          />

          <Button
            type="button"
            variant={editor.isActive("italic") ? "primary" : "ghost"}
            size="compact"
            aria-pressed={editor.isActive("italic")}
            aria-label="نص مائل"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            icon={<Italic size={15} strokeWidth={1.75} aria-hidden="true" />}
          />

          <Button
            type="button"
            variant={editor.isActive("link") ? "primary" : "ghost"}
            size="compact"
            aria-pressed={editor.isActive("link")}
            aria-label="إضافة أو تعديل رابط"
            onClick={() => {
              const currentHref = String(
                editor.getAttributes("link").href ?? ""
              );
              setLinkModalState({ open: true, initialUrl: currentHref });
            }}
            icon={<Link2 size={15} strokeWidth={1.75} aria-hidden="true" />}
          />

          <span
            aria-hidden="true"
            className="mx-1 h-5 w-px bg-border-hairline"
          />

          <Button
            type="button"
            variant={
              editor.isActive("heading", { level: 2 }) ? "primary" : "ghost"
            }
            size="compact"
            aria-pressed={editor.isActive("heading", { level: 2 })}
            aria-label="عنوان رئيسي H2"
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 2 }).run()
            }
            icon={<Heading2 size={15} strokeWidth={1.75} aria-hidden="true" />}
          />

          <Button
            type="button"
            variant={
              editor.isActive("heading", { level: 3 }) ? "primary" : "ghost"
            }
            size="compact"
            aria-pressed={editor.isActive("heading", { level: 3 })}
            aria-label="عنوان فرعي H3"
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 3 }).run()
            }
            icon={<Heading3 size={15} strokeWidth={1.75} aria-hidden="true" />}
          />

          <Button
            type="button"
            variant={editor.isActive("blockquote") ? "primary" : "ghost"}
            size="compact"
            aria-pressed={editor.isActive("blockquote")}
            aria-label="اقتباس بارز"
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            icon={<Quote size={15} strokeWidth={1.75} aria-hidden="true" />}
          />

          <Button
            type="button"
            variant={editor.isActive("bulletList") ? "primary" : "ghost"}
            size="compact"
            aria-pressed={editor.isActive("bulletList")}
            aria-label="قائمة نقطية"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            icon={<List size={15} strokeWidth={1.75} aria-hidden="true" />}
          />

          <Button
            type="button"
            variant={editor.isActive("orderedList") ? "primary" : "ghost"}
            size="compact"
            aria-pressed={editor.isActive("orderedList")}
            aria-label="قائمة مرقمة"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            icon={
              <ListOrdered size={15} strokeWidth={1.75} aria-hidden="true" />
            }
          />

          <span
            aria-hidden="true"
            className="mx-1 h-5 w-px bg-border-hairline"
          />

          <Button
            type="button"
            variant="ghost"
            size="compact"
            onClick={() => setMediaModalOpen(true)}
            icon={<ImageIcon size={15} strokeWidth={1.5} aria-hidden="true" />}
          >
            صورة
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="compact"
            onClick={() => setYoutubeModalOpen(true)}
            icon={<Video size={15} strokeWidth={1.5} aria-hidden="true" />}
          >
            يوتيوب
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="compact"
            onClick={() => setStatModalOpen(true)}
            icon={<BarChart2 size={15} strokeWidth={1.5} aria-hidden="true" />}
          >
            رقم + مصدر
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="compact"
            onClick={() => setQaModalOpen(true)}
            icon={
              <MessageSquareQuote
                size={15}
                strokeWidth={1.5}
                aria-hidden="true"
              />
            }
          >
            سؤال وجواب
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="compact"
            onClick={() =>
              editor
                .chain()
                .focus()
                .insertContent({ type: "editorialDivider" })
                .run()
            }
            icon={<Minus size={15} strokeWidth={1.5} aria-hidden="true" />}
          >
            فاصل
          </Button>

          <span
            aria-hidden="true"
            className="mx-1 h-5 w-px bg-border-hairline"
          />

          <Button
            type="button"
            variant="ghost"
            size="compact"
            aria-label="تراجع"
            disabled={!editor.can().undo()}
            onClick={() => editor.chain().focus().undo().run()}
            icon={
              <Undo2
                size={15}
                strokeWidth={1.5}
                className="rtl:-scale-x-100"
                aria-hidden="true"
              />
            }
          />

          <Button
            type="button"
            variant="ghost"
            size="compact"
            aria-label="إعادة"
            disabled={!editor.can().redo()}
            onClick={() => editor.chain().focus().redo().run()}
            icon={
              <Redo2
                size={15}
                strokeWidth={1.5}
                className="rtl:-scale-x-100"
                aria-hidden="true"
              />
            }
          />
        </div>
      ) : null}

      {/* Writing Canvas */}
      <div className="rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-5 md:p-8">
        <EditorContent editor={editor} />
      </div>

      {/* Viewport-Safe Slash (/) Command Menu */}
      {slashState.open && editable ? (
        <div
          role="listbox"
          aria-label="أوامر إدراج الكتل"
          style={{
            position: "fixed",
            top: `${slashState.top}px`,
            left: `${slashState.left}px`,
          }}
          className="z-50 w-72 max-h-72 overflow-y-auto rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated p-1.5 shadow-[var(--shadow-floating)]"
        >
          {filteredCommands.length === 0 ? (
            <p className="px-3 py-2 text-[length:var(--text-caption)] text-ink-muted">
              لا توجد كتلة مطابقة لـ «{slashState.query}»
            </p>
          ) : (
            filteredCommands.map((cmd, idx) => {
              const Icon = cmd.Icon;
              const isSelected = idx === selectedSlashIndex;
              return (
                <button
                  key={cmd.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    clearSlashRangeAndRun(cmd.run);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-[var(--radius-control)] px-3 py-2 text-start text-[length:var(--text-meta)] transition-colors duration-[var(--motion-fast)]",
                    isSelected
                      ? "bg-surface-subtle font-semibold text-ink-primary"
                      : "text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                  )}
                >
                  <Icon
                    size={16}
                    strokeWidth={1.5}
                    className={cn(
                      "shrink-0",
                      isSelected ? "text-accent-primary" : "text-ink-muted"
                    )}
                    aria-hidden="true"
                  />
                  <span>{cmd.label}</span>
                </button>
              );
            })
          )}
        </div>
      ) : null}

      {/* Block Insertion Modals */}
      <MediaPickerModal
        open={mediaModalOpen}
        onOpenChange={setMediaModalOpen}
        title="إدراج صورة داخل المتن"
        onSelect={({ asset, publicUrl }) => {
          insertBlockContent({
            type: "image",
            attrs: {
              mediaId: asset.id,
              src: publicUrl,
              alt: asset.alt_text,
              caption: asset.caption,
              credit: asset.credit,
              focalX: asset.focal_x,
              focalY: asset.focal_y,
            },
          });
        }}
      />

      <YouTubeInsertModal
        open={youtubeModalOpen}
        onOpenChange={setYoutubeModalOpen}
        onInsert={(attrs) => {
          insertBlockContent({
            type: "youtubeBlock",
            attrs,
          });
        }}
      />

      <PullStatInsertModal
        open={statModalOpen}
        onOpenChange={setStatModalOpen}
        onInsert={(attrs) => {
          insertBlockContent({
            type: "pullStatBlock",
            attrs,
          });
        }}
      />

      <QAInsertModal
        open={qaModalOpen}
        onOpenChange={setQaModalOpen}
        onInsert={(attrs) => {
          insertBlockContent({
            type: "qaBlock",
            attrs,
          });
        }}
      />

      <LinkInsertModal
        key={linkModalState.open ? linkModalState.initialUrl : "closed"}
        open={linkModalState.open}
        onOpenChange={(open) =>
          setLinkModalState((prev) => ({ ...prev, open }))
        }
        initialUrl={linkModalState.initialUrl}
        onApply={(url) => {
          editor
            .chain()
            .focus()
            .extendMarkRange("link")
            .setLink({ href: url })
            .run();
        }}
        onRemove={() => {
          editor.chain().focus().extendMarkRange("link").unsetLink().run();
        }}
      />
    </div>
  );
}
