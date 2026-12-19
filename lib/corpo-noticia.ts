import sanitizeHtml from "sanitize-html";

const TAGS = (
  "a b blockquote br caption col colgroup div em figcaption figure h1 h2 h3 h4 h5 h6 hr i iframe img li mark " +
  "ol p pre s span strong sub sup table tbody td tfoot th thead tr u ul"
).split(" ");

/** Limpa o texto de uma notícia: fica o que o editor produz; scripts e eventos caem. */
export function sanitizarCorpo(html: string) {
  return sanitizeHtml(html, {
    allowedTags: TAGS,
    allowedAttributes: {
      "*": ["class", "style", "title", "data-original"],
      a: ["href", "target", "rel"],
      img: ["src", "alt", "width", "height", "loading"],
      iframe: ["src", "allow", "allowfullscreen", "frameborder", "width", "height"],
      td: ["colspan", "rowspan"],
      th: ["colspan", "rowspan"],
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedIframeHostnames: ["www.youtube.com", "www.youtube-nocookie.com", "player.vimeo.com", "www.facebook.com"],
    transformTags: {
      a: (tagName, attribs) => ({ tagName, attribs: { ...attribs, rel: "noopener noreferrer" } }),
    },
  });
}
