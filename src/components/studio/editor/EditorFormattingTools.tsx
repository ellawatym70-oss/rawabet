import type { ReactNode } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import { Bold, BookOpen, Italic, Link2, List, ListOrdered, Quote, Redo2, Underline, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { cn } from "@/lib/cn";

const toolClasses = "min-h-[var(--control-height-public)] min-w-[var(--control-height-public)] px-[var(--space-2)] lg:min-h-[var(--control-height-studio)] lg:min-w-[var(--control-height-studio)]";

function ToolsGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-[var(--space-1)] ps-[var(--space-1)] pe-[var(--space-2)] lg:border-e lg:border-border-hairline lg:ps-[var(--space-2)] lg:last:border-e-0">
      <span aria-hidden="true" className="text-[length:var(--text-caption)] font-medium text-ink-secondary">{label}</span>
      <div className="flex flex-wrap items-center gap-[var(--space-1)]">{children}</div>
    </div>
  );
}

function Tool({ label, icon, active, shortcuts, disabled, onClick }: {
  label: string;
  icon: ReactNode;
  active?: boolean;
  shortcuts?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button type="button" variant="ghost" size="studio" aria-label={label} title={label}
      aria-pressed={active} aria-keyshortcuts={shortcuts} disabled={disabled}
      className={cn(toolClasses, active && "border-accent-primary bg-surface-subtle text-ink-primary")}
      onMouseDown={(event) => event.preventDefault()} onClick={onClick}>
      {icon}
    </Button>
  );
}

export function EditorFormattingTools({ editor, onLink, onGlossary }: {
  editor: Editor;
  onLink: () => void;
  onGlossary: () => void;
}) {
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      style: current.isActive("heading", { level: 2 }) ? "h2" : current.isActive("heading", { level: 3 }) ? "h3" : "paragraph",
      bold: current.isActive("bold"), italic: current.isActive("italic"), underline: current.isActive("underline"),
      link: current.isActive("link"), bulletList: current.isActive("bulletList"),
      orderedList: current.isActive("orderedList"), quote: current.isActive("blockquote"),
      canUndo: current.can().undo(), canRedo: current.can().redo(),
    }),
  });

  return (
    <div className="flex flex-wrap items-start gap-y-[var(--space-3)] p-[var(--space-2)]" aria-label="تنسيق النص">
      <ToolsGroup label="النمط">
        <Select density="studio" aria-label="نمط الفقرة" value={state.style}
          className="min-h-[var(--control-height-public)] lg:min-h-[var(--control-height-studio)]"
          onChange={({ target }) => {
            const chain = editor.chain().focus();
            if (target.value === "paragraph") chain.setParagraph().run();
            else chain.setHeading({ level: target.value === "h2" ? 2 : 3 }).run();
          }}>
          <option value="paragraph">نص عادي</option>
          <option value="h2">عنوان قسم</option>
          <option value="h3">عنوان فرعي</option>
        </Select>
      </ToolsGroup>
      <ToolsGroup label="النص">
        <Tool label="نص عريض" icon={<Bold size={17} aria-hidden="true" />} active={state.bold} shortcuts="Control+B Meta+B" onClick={() => editor.chain().focus().toggleBold().run()} />
        <Tool label="نص مائل" icon={<Italic size={17} aria-hidden="true" />} active={state.italic} shortcuts="Control+I Meta+I" onClick={() => editor.chain().focus().toggleItalic().run()} />
        <Tool label="تسطير النص" icon={<Underline size={17} aria-hidden="true" />} active={state.underline} shortcuts="Control+U Meta+U" onClick={() => editor.chain().focus().toggleUnderline().run()} />
        <Tool label="إضافة أو تعديل رابط" icon={<Link2 size={17} aria-hidden="true" />} active={state.link} onClick={onLink} />
      </ToolsGroup>
      <ToolsGroup label="الفقرة">
        <Tool label="قائمة نقطية" icon={<List size={17} aria-hidden="true" />} active={state.bulletList} onClick={() => editor.chain().focus().toggleBulletList().run()} />
        <Tool label="قائمة مرقمة" icon={<ListOrdered size={17} aria-hidden="true" />} active={state.orderedList} onClick={() => editor.chain().focus().toggleOrderedList().run()} />
        <Tool label="اقتباس" icon={<Quote size={17} aria-hidden="true" />} active={state.quote} onClick={() => editor.chain().focus().toggleBlockquote().run()} />
        <Tool label="إدراج شرح مصطلح" icon={<BookOpen size={17} aria-hidden="true" />} onClick={onGlossary} />
      </ToolsGroup>
      <ToolsGroup label="التعديلات">
        <Tool label="تراجع" icon={<Undo2 size={17} className="rtl:-scale-x-100" aria-hidden="true" />} disabled={!state.canUndo} onClick={() => editor.chain().focus().undo().run()} />
        <Tool label="إعادة" icon={<Redo2 size={17} className="rtl:-scale-x-100" aria-hidden="true" />} disabled={!state.canRedo} onClick={() => editor.chain().focus().redo().run()} />
      </ToolsGroup>
    </div>
  );
}
