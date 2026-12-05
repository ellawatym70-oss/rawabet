"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { NodeSelection } from "@tiptap/pm/state";
import { EditorContent, useEditor } from "@tiptap/react";
import {
  BarChart2,
  Bold,
  BookMarked,
  BookOpen,
  BookOpenCheck,
  ChevronDown,
  Clock,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  LineChart,
  Link2,
  List,
  ListOrdered,
  MessageSquareQuote,
  Minus,
  Quote,
  Redo2,
  SeparatorHorizontal,
  Undo2,
  Video,
} from "lucide-react";
import type { EditorialArticleType } from "@/components/ui/Badge";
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
import {
  CalloutBoxInsertModal,
  ChapterBreakInsertModal,
  DataChartInsertModal,
  GlossaryTermInsertModal,
  RelatedArticleInsertModal,
  TimelineInsertModal,
} from "./NewsroomBlockModals";
import { cleanPastedHtml } from "./paste-cleaner";

export interface TipTapCanvasProps {
  initialContentJson: Record<string, unknown>;
  editable: boolean;
  articleType: EditorialArticleType;
  articleId?: string | null;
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

type BlockCommandId =
  | "chapterBreak"
  | "calloutBox"
  | "timelineBlock"
  | "dataChartBlock"
  | "pullStat"
  | "qa"
  | "image"
  | "youtube"
  | "relatedArticle"
  | "divider";

interface SlashCommandItem {
  id: string;
  label: string;
  keywords: string;
  Icon: typeof Heading2;
  run: () => void;
}

const PRIORITY_BLOCKS_BY_TYPE: Record<EditorialArticleType, BlockCommandId[]> = {
  investigation: [
    "chapterBreak",
    "calloutBox",
    "timelineBlock",
    "pullStat",
    "image",
    "relatedArticle",
  ],
  interview: ["qa", "youtube", "image", "relatedArticle", "calloutBox"],
  data_report: [
    "dataChartBlock",
    "pullStat",
    "calloutBox",
    "image",
    "relatedArticle",
  ],
  story: ["chapterBreak", "image", "calloutBox", "youtube", "divider"],
  news: ["calloutBox", "image", "youtube", "relatedArticle", "pullStat"],
  article: ["calloutBox", "image", "pullStat", "relatedArticle", "divider"],
};

export function TipTapCanvas({
  initialContentJson,
  editable,
  articleType,
  articleId,
  onChangeJson,
}: TipTapCanvasProps) {
  const extensions = useMemo(() => buildEditorialExtensions(), []);

  const [mediaModalOpen, setMediaModalOpen] = useState(false);
  const [youtubeModalOpen, setYoutubeModalOpen] = useState(false);
  const [statModalOpen, setStatModalOpen] = useState(false);
  const [qaModalOpen, setQaModalOpen] = useState(false);
  const [chapterModalOpen, setChapterModalOpen] = useState(false);
  const [calloutModalOpen, setCalloutModalOpen] = useState(false);
  const [timelineModalOpen, setTimelineModalOpen] = useState(false);
  const [chartModalOpen, setChartModalOpen] = useState(false);
  const [relatedModalOpen, setRelatedModalOpen] = useState(false);
  const [glossaryModalState, setGlossaryModalState] = useState<{
    open: boolean;
    initialTerm: string;
  }>({ open: false, initialTerm: "" });
  const [showAllBlocksRow, setShowAllBlocksRow] = useState(false);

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
    // Changing editability is not an edit to the article document.
    editor?.setEditable(editable, false);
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

  const blockCatalog: Record<
    BlockCommandId,
    { label: string; slashLabel: string; keywords: string; Icon: typeof Heading2; run: () => void }
  > = {
    chapterBreak: {
      label: "فصل",
      slashLabel: "فاصل فصل تحريري (تحقيق/قصة)",
      keywords: "فصل مشهد تحقيق يوميات chapter",
      Icon: SeparatorHorizontal,
      run: () => setChapterModalOpen(true),
    },
    calloutBox: {
      label: "صندوق",
      slashLabel: "صندوق صحفي (سياق/منهجية/حق الرد)",
      keywords: "صندوق منهجية سياق وثيقة حق رد callout",
      Icon: BookMarked,
      run: () => setCalloutModalOpen(true),
    },
    timelineBlock: {
      label: "خط زمني",
      slashLabel: "خط زمني متسلسل (Timeline)",
      keywords: "خط زمني تسلسل احداث timeline",
      Icon: Clock,
      run: () => setTimelineModalOpen(true),
    },
    dataChartBlock: {
      label: "رسم بياني",
      slashLabel: "رسم بياني + جدول بديل",
      keywords: "رسم بياني بيانات جدول احصاء chart",
      Icon: LineChart,
      run: () => setChartModalOpen(true),
    },
    pullStat: {
      label: "رقم + مصدر",
      slashLabel: "رقم مهم + مصدر",
      keywords: "رقم احصائية نسبة مصدر stat",
      Icon: BarChart2,
      run: () => setStatModalOpen(true),
    },
    qa: {
      label: "سؤال وجواب",
      slashLabel: "سؤال وجواب (للحوارات)",
      keywords: "سؤال جواب حوار qa",
      Icon: MessageSquareQuote,
      run: () => setQaModalOpen(true),
    },
    image: {
      label: "صورة بمصدر",
      slashLabel: "صورة تحريرية بمصدر ووصف",
      keywords: "صورة ميديا غلاف تصوير image",
      Icon: ImageIcon,
      run: () => setMediaModalOpen(true),
    },
    youtube: {
      label: "يوتيوب",
      slashLabel: "فيديو يوتيوب (Zero-Egress)",
      keywords: "فيديو يوتيوب youtube مقطع",
      Icon: Video,
      run: () => setYoutubeModalOpen(true),
    },
    relatedArticle: {
      label: "اقرأ أيضاً",
      slashLabel: "إحالة مادة: اقرأ أيضاً في روابط",
      keywords: "اقرا ايضا مادة ذات صلة ربط related",
      Icon: BookOpenCheck,
      run: () => setRelatedModalOpen(true),
    },
    divider: {
      label: "فاصل",
      slashLabel: "فاصل تحريري هادئ",
      keywords: "فاصل خط divider",
      Icon: Minus,
      run: () => insertBlockContent({ type: "editorialDivider" }),
    },
  };

  const priorityIds = PRIORITY_BLOCKS_BY_TYPE[articleType];
  const secondaryIds = (Object.keys(blockCatalog) as BlockCommandId[]).filter(
    (id) => !priorityIds.includes(id)
  );

  const orderedBlockCommands: SlashCommandItem[] = [
    ...priorityIds,
    ...secondaryIds,
  ].map((id) => ({
    id,
    label: blockCatalog[id].slashLabel,
    keywords: blockCatalog[id].keywords,
    Icon: blockCatalog[id].Icon,
    run: blockCatalog[id].run,
  }));

  const formattingCommands: SlashCommandItem[] = [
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
      id: "glossaryTerm",
      label: "شرح مصطلح (Glossary)",
      keywords: "مصطلح تعريف قاموس glossary",
      Icon: BookOpen,
      run: () => {
        const selected =
          editor && !editor.state.selection.empty
            ? editor.state.doc.textBetween(
                editor.state.selection.from,
                editor.state.selection.to,
                " "
              )
            : "";
        setGlossaryModalState({ open: true, initialTerm: selected.trim() });
      },
    },
  ];

  const allCommands = [...orderedBlockCommands, ...formattingCommands];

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
      {/* Type-Adaptive Toolbar */}
      {editable ? (
        <div className="space-y-2 rounded-[var(--radius-callout)] border border-border-hairline bg-surface-elevated p-2">
          <div
            role="toolbar"
            aria-label="أدوات تنسيق النص وإدراج الكتل"
            className="flex flex-wrap items-center gap-1"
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

            <Button
              type="button"
              variant={editor.isActive("glossaryTerm") ? "primary" : "ghost"}
              size="compact"
              aria-label="إدراج شرح مصطلح"
              onClick={() => {
                const selected = !editor.state.selection.empty
                  ? editor.state.doc.textBetween(
                      editor.state.selection.from,
                      editor.state.selection.to,
                      " "
                    )
                  : "";
                setGlossaryModalState({ open: true, initialTerm: selected.trim() });
              }}
              icon={<BookOpen size={15} strokeWidth={1.75} aria-hidden="true" />}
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

            {/* Prioritized Section-Specific Blocks */}
            {priorityIds.map((blockId) => {
              const def = blockCatalog[blockId];
              const Icon = def.Icon;
              return (
                <Button
                  key={blockId}
                  type="button"
                  variant="ghost"
                  size="compact"
                  onClick={def.run}
                  icon={<Icon size={15} strokeWidth={1.5} aria-hidden="true" />}
                >
                  {def.label}
                </Button>
              );
            })}

            <Button
              type="button"
              variant={showAllBlocksRow ? "secondary" : "ghost"}
              size="compact"
              aria-expanded={showAllBlocksRow}
              onClick={() => setShowAllBlocksRow((p) => !p)}
              icon={
                <ChevronDown size={14} strokeWidth={1.5} aria-hidden="true" />
              }
            >
              كتل إضافية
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

          {showAllBlocksRow ? (
            <div className="flex flex-wrap items-center gap-1 border-t border-border-hairline pt-2">
              {secondaryIds.map((blockId) => {
                const def = blockCatalog[blockId];
                const Icon = def.Icon;
                return (
                  <Button
                    key={blockId}
                    type="button"
                    variant="ghost"
                    size="compact"
                    onClick={def.run}
                    icon={<Icon size={14} strokeWidth={1.5} aria-hidden="true" />}
                  >
                    {def.label}
                  </Button>
                );
              })}
            </div>
          ) : null}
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
        title="إدراج صورة تحريرية داخل المتن"
        onSelect={({ asset, publicUrl }) => {
          insertBlockContent({
            type: "editorialImage",
            attrs: {
              mediaId: asset.id,
              src: publicUrl,
              alt: asset.alt_text,
              caption: asset.caption,
              credit: asset.credit,
              focalX: asset.focal_x,
              focalY: asset.focal_y,
              layout: "standard",
            },
          });
        }}
      />

      <YouTubeInsertModal
        open={youtubeModalOpen}
        onOpenChange={setYoutubeModalOpen}
        onInsert={(attrs) => {
          insertBlockContent({ type: "youtubeBlock", attrs });
        }}
      />

      <PullStatInsertModal
        open={statModalOpen}
        onOpenChange={setStatModalOpen}
        onInsert={(attrs) => {
          insertBlockContent({ type: "pullStatBlock", attrs });
        }}
      />

      <QAInsertModal
        open={qaModalOpen}
        onOpenChange={setQaModalOpen}
        onInsert={(attrs) => {
          insertBlockContent({ type: "qaBlock", attrs });
        }}
      />

      <ChapterBreakInsertModal
        open={chapterModalOpen}
        onOpenChange={setChapterModalOpen}
        onInsert={(attrs) => {
          insertBlockContent({ type: "chapterBreak", attrs });
        }}
      />

      <CalloutBoxInsertModal
        open={calloutModalOpen}
        onOpenChange={setCalloutModalOpen}
        onInsert={(attrs) => {
          insertBlockContent({ type: "calloutBox", attrs });
        }}
      />

      <TimelineInsertModal
        open={timelineModalOpen}
        onOpenChange={setTimelineModalOpen}
        onInsert={(attrs) => {
          insertBlockContent({ type: "timelineBlock", attrs });
        }}
      />

      <DataChartInsertModal
        open={chartModalOpen}
        onOpenChange={setChartModalOpen}
        onInsert={(attrs) => {
          insertBlockContent({ type: "dataChartBlock", attrs });
        }}
      />

      <RelatedArticleInsertModal
        open={relatedModalOpen}
        onOpenChange={setRelatedModalOpen}
        excludeArticleId={articleId}
        onInsert={(attrs) => {
          insertBlockContent({ type: "relatedArticleBlock", attrs });
        }}
      />

      <LinkInsertModal
        key={`link-modal-${linkModalState.open ? linkModalState.initialUrl : "closed"}`}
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

      <GlossaryTermInsertModal
        key={`glossary-modal-${glossaryModalState.open ? glossaryModalState.initialTerm : "closed"}`}
        open={glossaryModalState.open}
        onOpenChange={(open) =>
          setGlossaryModalState((prev) => ({ ...prev, open }))
        }
        initialTerm={glossaryModalState.initialTerm}
        onInsert={(attrs) => {
          editor
            .chain()
            .focus()
            .insertContent([
              { type: "glossaryTerm", attrs },
              { type: "text", text: " " },
            ])
            .run();
        }}
      />
    </div>
  );
}
