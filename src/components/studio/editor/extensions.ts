import { Node, mergeAttributes } from "@tiptap/core";
import ImageExtension from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { ReactNodeViewRenderer } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  EditorialDividerNodeView,
  EditorialImageNodeView,
  PullStatNodeView,
  QANodeView,
  YouTubeNodeView,
} from "./NodeViews";

export const EditorialImageExtension = ImageExtension.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      mediaId: { default: null },
      caption: { default: "" },
      credit: { default: "" },
      focalX: { default: 0.5 },
      focalY: { default: 0.5 },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(EditorialImageNodeView);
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
    YouTubeBlockExtension,
    PullStatBlockExtension,
    QABlockExtension,
    EditorialDividerExtension,
  ];
}
