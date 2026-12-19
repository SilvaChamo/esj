import { Node } from '@tiptap/core';
import { CELL_STYLE, TABLE_STYLE } from './editor-table';

export const GOLD_BOX = /border-left:\s*4px solid (#cfa84b|rgb\(207,\s*168,\s*75\))/i;

const isBlock = (el: HTMLElement) => {
  if (el.tagName === 'FIGURE') return !!el.querySelector('img') && !!el.querySelector(':scope > :is(h2, h3, h4, p, table, ul, ol, div), figcaption :is(p, ul, ol, div)');
  if (el.tagName !== 'DIV') return true;
  const style = el.getAttribute('style');
  return !!style && !el.matches('.ec-callout, .ec-fig-row, .wp-caption') && !GOLD_BOX.test(style);
};

const TAGS = new Set(('a article audio b blockquote br caption cite circle code col colgroup defs div ellipse em figcaption figure font g h1 h2 h3 h4 h5 h6 hr i iframe img li line linearGradient mark ol p path picture polygon polyline pre rect ' +
  's section small source span stop strong style sub sup svg table tbody td text tfoot th thead tr tspan u ul video').split(' '));

const ATTRS = new Set(('allow allowfullscreen alt border cellpadding class colspan controls cx cy d decoding dir fetchpriority fill font-family font-size font-weight frameborder height href id lang loading offset points poster preserveaspectratio ' +
  'r rel role rowspan rx ry src start stop-color stroke stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-width style tabindex target text-anchor title transform type viewbox width x x1 x2 xmlns y y1 y2').split(' '));

function safeUrl(tag: string, value: string) {
  const url = value.replace(/[\u0000- ]/g, '');
  if (tag === 'iframe') return /^(https:)?\/\//i.test(url);
  if (tag === 'img' && /^data:image\//i.test(url)) return true;
  return !/^[a-z][a-z0-9+.-]*:/i.test(url) || /^(https?|mailto|tel):/i.test(url);
}

function safeHtml(el: Element) {
  const copy = el.cloneNode(true) as Element;
  copy.querySelectorAll('*').forEach((n) => { if (!TAGS.has(n.localName)) n.remove(); });
  [copy, ...copy.querySelectorAll('*')].forEach((n) => {
    [...n.attributes].forEach((a) => {
      const name = a.name.toLowerCase();
      const known = ATTRS.has(name) || name.startsWith('data-') || name.startsWith('aria-');
      if (!known || (/^(href|src|poster)$/.test(name) && !safeUrl(n.localName, a.value))) n.removeAttributeNode(a);
    });
  });
  return copy.outerHTML;
}

export const HtmlBlock = Node.create({
  name: 'htmlBlock',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes: () => ({ html: { default: '', rendered: false, parseHTML: safeHtml } }),
  parseHTML: () => ['div', 'figure', 'svg', 'style', 'iframe', 'video', 'audio'].map((tag) => ({ tag, priority: 70, getAttrs: (el: HTMLElement) => (isBlock(el) ? null : false) })),
  renderHTML: ({ node }) => {
    const template = document.createElement('template');
    template.innerHTML = node.attrs.html;
    return template.content.firstElementChild as HTMLElement;
  },
  addNodeView: () => ({ node }) => {
    const dom = document.createElement('div');
    dom.className = 'ec-html';
    dom.contentEditable = 'false';
    dom.innerHTML = node.attrs.html;
    return { dom };
  },
});

export function cleanPasted(html: string) {
  if (html.includes('data-pm-slice')) return html;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.body.querySelectorAll('svg, style, iframe, video, audio').forEach((n) => n.remove());
  doc.body.querySelectorAll('div[style]').forEach((d) => { if (!GOLD_BOX.test(d.getAttribute('style') || '')) d.removeAttribute('style'); });
  doc.body.querySelectorAll('table').forEach((t) => t.setAttribute('style', TABLE_STYLE));
  doc.body.querySelectorAll('thead, tr').forEach((r) => r.removeAttribute('style'));
  doc.body.querySelectorAll('td, th').forEach((c) => c.setAttribute('style', CELL_STYLE[c.tagName === 'TH' ? 'th' : 'td']));
  return doc.body.innerHTML;
}
