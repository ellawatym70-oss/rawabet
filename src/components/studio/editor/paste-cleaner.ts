const ALLOWED_TAGS = new Set([
  "p",
  "h2",
  "h3",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "blockquote",
  "ul",
  "ol",
  "li",
  "a",
  "br",
]);

function normalizeHref(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function sanitizeNode(node: globalThis.Node, doc: Document): globalThis.Node | null {
  if (node.nodeType === 3) {
    return doc.createTextNode(node.textContent ?? "");
  }

  if (node.nodeType !== 1) {
    return null;
  }

  const el = node as Element;
  const rawTag = el.tagName.toLowerCase();

  if (
    rawTag === "script" ||
    rawTag === "style" ||
    rawTag === "meta" ||
    rawTag === "link" ||
    rawTag === "xml" ||
    rawTag === "o:p"
  ) {
    return null;
  }

  let mappedTag = rawTag;
  if (rawTag === "h1") mappedTag = "h2";
  if (rawTag === "h4" || rawTag === "h5" || rawTag === "h6") mappedTag = "h3";
  if (rawTag === "div") mappedTag = "p";

  const childFragment = doc.createDocumentFragment();
  for (const child of Array.from(el.childNodes)) {
    const cleanChild = sanitizeNode(child, doc);
    if (cleanChild) {
      childFragment.appendChild(cleanChild);
    }
  }

  // Unwrap styling spans/font tags while keeping their cleaned children
  if (!ALLOWED_TAGS.has(mappedTag)) {
    return childFragment;
  }

  if (mappedTag === "a") {
    const safeHref = normalizeHref(el.getAttribute("href"));
    if (!safeHref) {
      return childFragment;
    }
    const anchor = doc.createElement("a");
    anchor.setAttribute("href", safeHref);
    anchor.setAttribute("rel", "noopener noreferrer nofollow");
    anchor.setAttribute("target", "_blank");
    anchor.appendChild(childFragment);
    return anchor;
  }

  const out = doc.createElement(mappedTag);
  out.appendChild(childFragment);
  return out;
}

/**
 * Strips Microsoft Word / Google Docs inline styles, fonts, spans, and scripts
 * during paste while retaining editorial headings, lists, quotes, and safe links.
 */
export function cleanPastedHtml(html: string): string {
  if (typeof DOMParser === "undefined" || !html) {
    return html;
  }

  const parser = new DOMParser();
  const parsed = parser.parseFromString(html, "text/html");
  const container = parsed.createElement("div");

  for (const child of Array.from(parsed.body.childNodes)) {
    const cleanChild = sanitizeNode(child, parsed);
    if (cleanChild) {
      container.appendChild(cleanChild);
    }
  }

  return container.innerHTML;
}
