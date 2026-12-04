import { Node, mergeAttributes } from "@tiptap/core";
import ImageExtension from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { ReactNodeViewRenderer } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  CalloutBoxNodeView,
  ChapterBreakNodeView,
  DataChartNodeView,
  EditorialDividerNodeView,
  EditorialImageNodeView,
  PullStatNodeView,
  QANodeView,
  RelatedArticleNodeView,
  TimelineNodeView,
  YouTubeNodeView,
} from "./NodeViews";

/**
 * Legacy `image` node extended for backward compatibility with existing drafts.
 */
export const EditorialImageExtension = ImageExtension.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      mediaId: { default: null },
      caption: { default: "" },
      credit: { default: "" },
      focalX: { default: 0.5 },
      focalY: { default: 0.5 },
      layout: { default: "standard" },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(EditorialImageNodeView);
  },
});

/**
 * Primary upgraded `editorialImage` node supporting inline caption,
 * photographer/source credit, alt text editing, and standard/wide layout.
 */
export const EditorialImageBlockExtension = Node.create({
  name: "editorialImage",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      mediaId: { default: null },
      src: { default: "" },
      alt: { default: "" },
      caption: { default: "" },
      credit: { default: "" },
      focalX: { default: 0.5 },
      focalY: { default: 0.5 },
      layout: { default: "standard" },
    };
  },

  parseHTML() {
    return [{ tag: "figure[data-rawabet-image]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "figure",
      mergeAttributes(HTMLAttributes, { "data-rawabet-image": "true" }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(EditorialImageNodeView);
  },
});

export const ChapterBreakExtension = Node.create({
  name: "chapterBreak",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      label: { default: "" },
      title: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-rawabet-chapter]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, { "data-rawabet-chapter": "true" }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ChapterBreakNodeView);
  },
});

export const CalloutBoxExtension = Node.create({
  name: "calloutBox",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      variant: { default: "context" },
      title: { default: "" },
      body: { default: "" },
      sourceLabel: { default: "" },
      sourceUrl: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: "aside[data-rawabet-callout]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "aside",
      mergeAttributes(HTMLAttributes, { "data-rawabet-callout": "true" }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutBoxNodeView);
  },
});

export const TimelineBlockExtension = Node.create({
  name: "timelineBlock",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      title: { default: "" },
      items: { default: [] },
    };
  },

  parseHTML() {
    return [{ tag: "section[data-rawabet-timeline]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "section",
      mergeAttributes(HTMLAttributes, { "data-rawabet-timeline": "true" }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(TimelineNodeView);
  },
});

export const DataChartBlockExtension = Node.create({
  name: "dataChartBlock",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      title: { default: "" },
      chartType: { default: "bar" },
      unit: { default: "" },
      sourceName: { default: "" },
      sourceUrl: { default: "" },
      rows: { default: [] },
    };
  },

  parseHTML() {
    return [{ tag: "figure[data-rawabet-chart]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "figure",
      mergeAttributes(HTMLAttributes, { "data-rawabet-chart": "true" }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(DataChartNodeView);
  },
});

export const RelatedArticleBlockExtension = Node.create({
  name: "relatedArticleBlock",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      articleId: { default: "" },
      slug: { default: "" },
      title: { default: "" },
      type: { default: "article" },
    };
  },

  parseHTML() {
    return [{ tag: "aside[data-rawabet-related]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "aside",
      mergeAttributes(HTMLAttributes, { "data-rawabet-related": "true" }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(RelatedArticleNodeView);
  },
});

export const YouTubeBlockExtension = Node.create({
  name: "youtubeBlock",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      videoId: { default: "" },
      title: { default: "" },
      caption: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-rawabet-youtube]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, { "data-rawabet-youtube": "true" }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(YouTubeNodeView);
  },
});

export const PullStatBlockExtension = Node.create({
  name: "pullStatBlock",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      value: { default: "" },
      label: { default: "" },
      sourceName: { default: "" },
      sourceUrl: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: "aside[data-rawabet-stat]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "aside",
      mergeAttributes(HTMLAttributes, { "data-rawabet-stat": "true" }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(PullStatNodeView);
  },
});

export const QABlockExtension = Node.create({
  name: "qaBlock",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      speaker: { default: "" },
      question: { default: "" },
      answer: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-rawabet-qa]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, { "data-rawabet-qa": "true" }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(QANodeView);
  },
});

export const EditorialDividerExtension = Node.create({
  name: "editorialDivider",
  group: "block",
  atom: true,

  parseHTML() {
    return [{ tag: "hr[data-rawabet-divider]" }];
  },

  renderHTML() {
    return ["hr", { "data-rawabet-divider": "true" }];
  },

  addNodeView() {
    return ReactNodeViewRenderer(EditorialDividerNodeView);
  },
});

/**
 * Inline domain-term annotation node storing `{ term, explanation }` cleanly
 * inside TipTap JSON without disrupting RTL paragraph composition.
 */
export const GlossaryTermExtension = Node.create({
  name: "glossaryTerm",
  group: "inline",
  inline: true,
  atom: true,

  addAttributes() {
    return {
      term: { default: "" },
      explanation: { default: "" },
    };
  },

  parseHTML() {
    return [
      {
        tag: "span[data-rawabet-glossary]",
        getAttrs: (el) => {
          if (typeof el === "string") return false;
          return {
            term: el.getAttribute("data-term") ?? el.textContent ?? "",
            explanation: el.getAttribute("data-explanation") ?? "",
          };
        },
      },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    const term = String(node.attrs.term ?? "");
    const explanation = String(node.attrs.explanation ?? "");
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-rawabet-glossary": "true",
        "data-term": term,
        "data-explanation": explanation,
        title: explanation || term,
        class:
          "underline decoration-dotted decoration-accent-primary underline-offset-4 text-ink-primary bg-surface-subtle px-1 rounded-[var(--radius-badge)]",
      }),
      term,
    ];
  },

  renderText({ node }) {
    return String(node.attrs.term ?? "");
  },
});

export function buildEditorialExtensions() {
  return [
    StarterKit.configure({
      heading: { levels: [2, 3] },
      code: false,
      codeBlock: false,
      strike: false,
      horizontalRule: false,
      link: {
        openOnClick: false,
        autolink: true,
        defaultProtocol: "https",
        HTMLAttributes: {
          rel: "noopener noreferrer nofollow",
          target: "_blank",
        },
      },
    }),
    Placeholder.configure({
      placeholder: ({ node }) => {
        if (node.type.name === "heading") {
          return "عنوان فرعي…";
        }
        return "اكتب النص هنا أو اضغط «/» لإدراج كتلة…";
      },
    }),
    EditorialImageExtension.configure({
      inline: false,
      allowBase64: false,
    }),
    EditorialImageBlockExtension,
    ChapterBreakExtension,
    CalloutBoxExtension,
    TimelineBlockExtension,
    DataChartBlockExtension,
    RelatedArticleBlockExtension,
    YouTubeBlockExtension,
    PullStatBlockExtension,
    QABlockExtension,
    EditorialDividerExtension,
    GlossaryTermExtension,
  ];
}
