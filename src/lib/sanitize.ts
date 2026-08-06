import sanitize from "sanitize-html";

/** Sanitizes rich-text HTML before it's ever persisted — every write path for
 * KB article bodies goes through this, so `dangerouslySetInnerHTML` on the
 * read side is rendering content we already know is clean. Allows the
 * formatting Tiptap's StarterKit produces; strips scripts/event handlers/etc. */
export function sanitizeHtml(html: string): string {
  return sanitize(html, {
    allowedTags: [
      "p", "br", "strong", "em", "s", "u", "code", "pre",
      "h1", "h2", "h3", "h4",
      "ul", "ol", "li",
      "blockquote", "a", "hr",
    ],
    allowedAttributes: {
      "a": ["href", "target", "rel"]
    }
  });
}
