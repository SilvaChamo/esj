'use client';

import './editor.css';

import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import { Node, mergeAttributes } from '@tiptap/core';
import { NodeSelection, Selection, type EditorState, type Transaction } from '@tiptap/pm/state';
import { addColumnAfter, addRowAfter, deleteColumn, deleteRow, deleteTable, toggleHeaderRow } from '@tiptap/pm/tables';
import { keepTableLook, NEW_TABLE, TABLE_EXTENSIONS } from './editor-table';
import { cleanPasted, GOLD_BOX, HtmlBlock } from './editor-html';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import {
  Bold,
  ChevronDown,
  Eraser,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  StickyNote,
  Strikethrough,
  Table as TableIcon,
  Underline as UnderlineIcon,
} from 'lucide-react';
const SITE_ID: string = 'esj';
import ImageChooser, { uploadToLibrary } from './ImageChooser';
import CropDialog from './CropDialog';
import { cropImage, type CropRect } from '@/lib/client-image';
import AdminSelect from './AdminSelect';

type Align = 'center' | 'left' | 'right';

const OECONOMICO = SITE_ID === 'oeconomico';
const BOX_STYLE = 'border-left:4px solid #CFA84B;background:#faf6ee;padding:12px 18px;margin:24px 0';

function dropEmptyParagraphs(html: string) {
  if (!OECONOMICO || !html || typeof DOMParser === 'undefined') return html;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.body.querySelectorAll('div[style*="CFA84B" i] p:empty').forEach((p) => p.remove());
  return doc.body.innerHTML;
}

const TABLE_ACTIONS: Array<{ label: string; title: string; command: (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean }> = [
  { label: '+ Linha', title: 'Juntar uma linha por baixo', command: keepTableLook(addRowAfter) },
  { label: '+ Coluna', title: 'Juntar uma coluna à direita', command: keepTableLook(addColumnAfter) },
  { label: '− Linha', title: 'Apagar a linha', command: deleteRow },
  { label: '− Coluna', title: 'Apagar a coluna', command: deleteColumn },
  { label: 'Cabeçalho', title: 'Pôr ou tirar o cabeçalho na primeira linha', command: keepTableLook(toggleHeaderRow) },
  { label: 'Apagar tabela', title: 'Apagar a tabela', command: deleteTable },
];

/** Classe e largura (em % do texto) com que a figura vai para o HTML: `ec-fig-left|right` + `style="width:NN%"`. */
function figureAttrs(align: Align, width: number | null, orig: string | null = null) {
  const out: Record<string, string> = {};
  if (orig) out['data-original'] = orig; // foto antes do recorte, para a repor
  if (align !== 'center') out.class = `ec-fig-${align}`;
  if (width) out.style = `width: ${width}%`;
  return out;
}

const srcOf = (img: Element) => (OECONOMICO && img.getAttribute('data-src')) || img.getAttribute('src');

/**
 * Imagem com legenda editável: <figure><img><figcaption>…</figcaption></figure>.
 * Pode ficar à esquerda ou à direita (o texto contorna-a), ter a largura mudada puxando o canto e ser movida
 * (arrastar, ou os botões ↑ ↓ que aparecem sobre a foto).
 */
const Figure = Node.create({
  name: 'figure',
  group: 'block',
  content: 'inline*',
  isolating: true,
  draggable: true,
  addAttributes() {
    // O que se lê do HTML decide-se nas regras de parseHTML (uma <img> solta tem `width` em píxeis, que aqui são %).
    const own = (def: unknown) => ({ default: def, parseHTML: () => null });
    return { src: own(null), alt: own(''), align: own('center'), width: own(null), orig: own(null) };
  },
  parseHTML() {
    const noCaption = () => document.createElement('figcaption'); // sem legenda: não se lê o resto (a foto não se duplica)
    const alignOf = (cls: string): Align => (/\b(ec-fig-left|alignleft)\b/.test(cls) ? 'left' : /\b(ec-fig-right|alignright)\b/.test(cls) ? 'right' : 'center');
    // Fotos de notícias antigas (do WordPress): só trazem a largura em píxeis; à esquerda/direita viram uma percentagem do texto.
    const widthOf = (align: Align, px: string | null, style: string | null) => {
      const pct = /width:\s*(\d+(?:\.\d+)?)%/.exec(style || '');
      if (pct) return Number(pct[1]);
      if (align === 'center') return null;
      const w = parseInt(px || '', 10);
      return w ? Math.min(100, Math.max(10, Math.round((w / 680) * 100))) : 40;
    };
    return [
      {
        tag: 'figure',
        contentElement: (el: HTMLElement) => el.querySelector('figcaption') ?? noCaption(),
        getAttrs: (fig: HTMLElement) => {
          const img = fig.querySelector('img');
          if (!img || !srcOf(img)) return false;
          const align = alignOf(fig.className);
          return { src: srcOf(img), alt: img.getAttribute('alt') || '', align, width: widthOf(align, img.getAttribute('width'), fig.getAttribute('style')), orig: fig.getAttribute('data-original') };
        },
      },
      {
        tag: 'div.wp-caption',
        contentElement: (el: HTMLElement) => el.querySelector('.wp-caption-text') ?? noCaption(),
        getAttrs: (box: HTMLElement) => {
          const img = box.querySelector('img');
          if (!img || !srcOf(img)) return false;
          const align = alignOf(box.className);
          return { src: srcOf(img), alt: img.getAttribute('alt') || '', align, width: widthOf(align, box.style.width || img.getAttribute('width'), null) };
        },
      },
      {
        tag: 'img[src]',
        priority: 60,
        getAttrs: (img: HTMLElement) => {
          const align = alignOf(img.className);
          return { src: srcOf(img), alt: img.getAttribute('alt') || '', align, width: widthOf(align, img.getAttribute('width'), null) };
        },
      },
    ];
  },
  renderHTML({ node }) {
    return ['figure', figureAttrs(node.attrs.align, node.attrs.width, node.attrs.orig), ['img', { src: node.attrs.src, alt: node.attrs.alt }], ['figcaption', 0]];
  },
  addKeyboardShortcuts() {
    return {
      // Enter na legenda: sai dela para um parágrafo novo logo a seguir à foto (a legenda é de uma só linha e não se divide).
      Enter: ({ editor }) => {
        const { $from, empty } = editor.state.selection;
        if (!empty || $from.parent.type.name !== this.name) return false;
        const after = $from.after();
        const next = editor.state.doc.nodeAt(after);
        const chain = editor.chain();
        if (!(next && next.type.name === 'paragraph' && next.content.size === 0)) chain.insertContentAt(after, { type: 'paragraph' });
        chain
          .command(({ tr }) => {
            tr.setSelection(Selection.near(tr.doc.resolve(after + 1), 1));
            return true;
          })
          .focus()
          .scrollIntoView()
          .run();
        return true;
      },
    };
  },
  addNodeView() {
    return ({ node, editor, getPos }) => {
      let current = node;
      const dom = document.createElement('figure');
      const media = document.createElement('div');
      media.className = 'ec-fig-media';
      media.contentEditable = 'false';
      const img = document.createElement('img');
      const caption = document.createElement('figcaption');
      const bar = document.createElement('div');
      bar.className = 'ec-fig-bar';
      const grip = document.createElement('span');
      grip.className = 'ec-fig-grip';
      grip.textContent = '⠿ Mover';
      grip.title = 'Arraste para mudar a foto de sítio';
      grip.draggable = true;
      const resize = document.createElement('span');
      resize.className = 'ec-fig-resize';
      resize.title = 'Puxe para mudar o tamanho';
      media.append(img, bar, resize);
      dom.append(media, caption);

      const pos = () => getPos() as number;
      const setAttrs = (attrs: Record<string, unknown>) => {
        editor.view.dispatch(editor.state.tr.setNodeMarkup(pos(), undefined, { ...current.attrs, ...attrs }));
      };
      const move = (dir: -1 | 1) => {
        const { state, view } = editor;
        const at = pos();
        const sibling = dir < 0 ? state.doc.resolve(at).nodeBefore : state.doc.resolve(at + current.nodeSize).nodeAfter;
        if (!sibling) return;
        const target = dir < 0 ? at - sibling.nodeSize : at + sibling.nodeSize;
        const tr = state.tr.delete(at, at + current.nodeSize).insert(target, current);
        tr.setSelection(NodeSelection.create(tr.doc, target));
        view.dispatch(tr.scrollIntoView());
      };
      const remove = () => {
        const { state, view } = editor;
        const $p = state.doc.resolve(pos());
        // Numa linha de duas fotos, apagar uma deixa a outra sozinha (a linha precisa de duas).
        if ($p.parent.type.name === 'figureRow') {
          const start = $p.before();
          view.dispatch(state.tr.replaceWith(start, start + $p.parent.nodeSize, $p.parent.child($p.index() === 0 ? 1 : 0)));
        } else view.dispatch(state.tr.delete(pos(), pos() + current.nodeSize));
      };

      const button = (label: string, title: string, on: () => void, key?: Align) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.title = title;
        b.dataset.align = key || '';
        b.addEventListener('mousedown', (e) => e.preventDefault());
        b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); on(); });
        return b;
      };
      const cropBtn = button('✂ Recortar', 'Recortar a foto', () => editor.view.dom.dispatchEvent(new CustomEvent('ec-fig-crop', { detail: { pos: pos(), src: current.attrs.src, orig: current.attrs.orig } })));
      cropBtn.classList.add('ec-fig-crop');
      const lightBtn = button('☀ Clarear', 'Clarear ou escurecer a foto', () => cropBtn.click());
      lightBtn.classList.add('ec-fig-crop');
      const revertBtn = button('↺ Original', 'Repor a foto sem recorte', () => { setAttrs({ src: current.attrs.orig, orig: null }); });
      revertBtn.classList.add('ec-fig-orig');
      bar.append(
        grip,
        button('◧ Esquerda', 'Foto à esquerda, com o texto a contornar', () => setAttrs({ align: 'left' }), 'left'),
        button('▣ Centro', 'Foto sozinha, centrada', () => setAttrs({ align: 'center', width: null }), 'center'),
        button('Direita ◨', 'Foto à direita, com o texto a contornar', () => setAttrs({ align: 'right' }), 'right'),
        cropBtn,
        lightBtn,
        revertBtn,
        button('↑', 'Subir um bloco', () => move(-1)),
        button('↓', 'Descer um bloco', () => move(1)),
        button('✕', 'Apagar a foto', remove),
      );
      bar.lastElementChild?.classList.add('ec-fig-del');
      // Nas laterais da foto: juntar outra foto ao lado (esquerda ou direita).
      (['left', 'right'] as const).forEach((side) => {
        const add = document.createElement('button');
        add.type = 'button';
        add.className = `ec-fig-add ec-fig-add-${side}`;
        add.textContent = '+';
        add.title = side === 'left' ? 'Juntar outra foto à esquerda' : 'Juntar outra foto à direita';
        add.addEventListener('mousedown', (e) => e.preventDefault());
        add.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          editor.view.dom.dispatchEvent(new CustomEvent('ec-fig-add', { detail: { index: editor.state.doc.resolve(pos()).index(0), side } }));
        });
        media.append(add);
      });

      // Clicar na foto selecciona-a (para a poder arrastar e mostrar os botões).
      img.addEventListener('click', () => editor.commands.setNodeSelection(pos()));

      // Mudar o tamanho: puxar o canto. A largura guarda-se em % da largura do texto.
      resize.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        resize.setPointerCapture(e.pointerId);
        const box = editor.view.dom as HTMLElement;
        const cs = getComputedStyle(box);
        const full = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        const startW = dom.getBoundingClientRect().width;
        const startX = e.clientX;
        const sign = current.attrs.align === 'right' ? -1 : 1;
        let pct = Math.round((startW / full) * 100);
        const onMove = (m: PointerEvent) => {
          pct = Math.min(100, Math.max(10, Math.round(((startW + sign * (m.clientX - startX)) / full) * 100)));
          dom.style.width = `${pct}%`;
        };
        const onUp = () => {
          resize.removeEventListener('pointermove', onMove);
          resize.removeEventListener('pointerup', onUp);
          resize.removeEventListener('pointercancel', onUp);
          setAttrs({ width: pct >= 100 ? null : pct });
        };
        resize.addEventListener('pointermove', onMove);
        resize.addEventListener('pointerup', onUp);
        resize.addEventListener('pointercancel', onUp);
      });

      const sync = (n: typeof node) => {
        current = n;
        if (img.getAttribute('src') !== n.attrs.src) img.setAttribute('src', n.attrs.src || '');
        img.setAttribute('alt', n.attrs.alt || '');
        dom.className = n.attrs.align !== 'center' ? `ec-fig-${n.attrs.align}` : '';
        dom.style.width = n.attrs.width ? `${n.attrs.width}%` : '';
        revertBtn.style.display = n.attrs.orig ? '' : 'none';
        bar.querySelectorAll('button[data-align]').forEach((b) => {
          const on = (b as HTMLElement).dataset.align === n.attrs.align;
          b.classList.toggle('is-on', on);
        });
      };
      sync(node);

      return {
        dom,
        contentDOM: caption,
        update(updated) {
          if (updated.type !== current.type) return false;
          sync(updated);
          return true;
        },
        // Cliques e arrastos nos botões e no canto são da foto; o resto (incluindo arrastar o "Mover") segue para o editor.
        stopEvent: (e) => {
          const t = e.target as HTMLElement;
          return !!t.closest?.('.ec-fig-bar, .ec-fig-resize, .ec-fig-add') && e.type !== 'dragstart' && e.type !== 'dragend';
        },
        ignoreMutation: (m) => (m.type === 'selection' ? false : !caption.contains(m.target)),
      };
    };
  },
});

/** Duas fotos lado a lado, a toda a largura, sem texto no meio; cada uma com a sua legenda por baixo. */
const FigureRow = Node.create({
  name: 'figureRow',
  group: 'block',
  content: 'figure figure',
  isolating: true,
  parseHTML() {
    return [{ tag: 'div.ec-fig-row' }];
  },
  renderHTML() {
    return ['div', { class: 'ec-fig-row' }, 0];
  },
});

/** Caixa de destaque: um bloco que pode ter título, texto, listas… lá dentro. */
const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes() {
    const attrs: Record<string, { default: string }> = {};
    if (OECONOMICO) attrs.style = { default: BOX_STYLE };
    return attrs;
  },
  parseHTML() {
    const boxed = { tag: 'div', getAttrs: (el: HTMLElement) => (GOLD_BOX.test(el.getAttribute('style') || '') ? null : false) };
    return [{ tag: 'div.ec-callout' }, ...(OECONOMICO ? [boxed] : [])];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', HTMLAttributes.style ? HTMLAttributes : mergeAttributes(HTMLAttributes, { class: 'ec-callout' }), 0];
  },
});

const EXTENSIONS = [
  StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { openOnClick: false } }),
  Image.configure({ allowBase64: false }),
  Figure,
  FigureRow,
  Callout,
  ...TABLE_EXTENSIONS,
  ...(OECONOMICO ? [HtmlBlock] : []),
];

type Json = Record<string, unknown>;

/** Insere um bloco depois do bloco onde está o cursor (ou no lugar dele, se estiver vazio) e põe lá o cursor. */
function insertBlock(editor: Editor, node: Json) {
  const { $to } = editor.state.selection;
  const emptyHere = $to.depth === 1 && $to.parent.isTextblock && $to.parent.content.size === 0;
  const at = emptyHere ? $to.before(1) : $to.depth === 0 ? $to.pos : $to.after(1);
  const chain = editor.chain();
  if (emptyHere) chain.deleteRange({ from: $to.before(1), to: $to.after(1) });
  chain
    .insertContentAt(at, node)
    .command(({ tr }) => {
      tr.setSelection(Selection.near(tr.doc.resolve(Math.min(at + 1, tr.doc.content.size)), 1));
      return true;
    })
    .focus()
    .scrollIntoView()
    .run();
}

/** Põe uma segunda foto ao lado (esquerda ou direita) da foto que é o bloco de topo `index`: as duas passam a ocupar a largura toda. */
function addSide(editor: Editor, index: number, side: 'left' | 'right', url: string) {
  const { state, view } = editor;
  const node = state.doc.maybeChild(index);
  if (!node || node.type.name !== 'figure') return;
  let pos = 0;
  for (let i = 0; i < index; i++) pos += state.doc.child(i).nodeSize;
  const { figure, figureRow } = state.schema.nodes;
  const mine = figure.create({ ...node.attrs, align: 'center', width: null }, node.content);
  const added = figure.create({ src: url, alt: '' });
  view.dispatch(state.tr.replaceWith(pos, pos + node.nodeSize, figureRow.create(null, side === 'left' ? [added, mine] : [mine, added])));
}

/** Posição do bloco de topo onde o cursor está, para a foto escolhida na galeria voltar a cair nele (-1 = no início). */
function cursorBlockIndex(editor: Editor) {
  const { $to } = editor.state.selection;
  return $to.depth >= 1 ? $to.index(0) : $to.index(0) - 1;
}

/** Insere um bloco depois do bloco de topo `index` (ou no lugar dele, se estiver vazio). */
function insertBlockAtIndex(editor: Editor, index: number, node: Json) {
  const doc = editor.state.doc;
  const last = doc.childCount - 1;
  const i = Math.min(index, last);
  let before = 0;
  for (let k = 0; k < i; k++) before += doc.child(k).nodeSize;
  const child = i >= 0 ? doc.child(i) : null;
  const emptyHere = !!child && child.isTextblock && child.content.size === 0;
  const at = !child ? 0 : emptyHere ? before : before + child.nodeSize;
  const chain = editor.chain();
  if (emptyHere && child) chain.deleteRange({ from: before, to: before + child.nodeSize });
  chain
    .insertContentAt(at, node)
    .command(({ tr }) => {
      tr.setSelection(Selection.near(tr.doc.resolve(Math.min(at + 1, tr.doc.content.size)), 1));
      return true;
    })
    .focus()
    .scrollIntoView()
    .run();
}

const BLOCKS: Array<{ label: string; node: Json }> = [
  { label: 'Parágrafo', node: { type: 'paragraph' } },
  { label: 'Título', node: { type: 'heading', attrs: { level: 2 } } },
  {
    label: 'Caixa de destaque',
    node: {
      type: 'callout',
      content: [
        OECONOMICO ? { type: 'paragraph', content: [{ type: 'text', text: 'Questões-Chave', marks: [{ type: 'bold' }] }] } : { type: 'heading', attrs: { level: 3 } },
        { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }] },
      ],
    },
  },
  { label: 'Lista', node: { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }] } },
  { label: 'Citação', node: { type: 'blockquote', content: [{ type: 'paragraph' }] } },
  { label: 'Tabela', node: NEW_TABLE },
];

function Btn({
  active = false,
  title,
  onClick,
  children,
}: {
  active?: boolean;
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex h-8 min-w-8 items-center justify-center rounded px-1.5 text-[13px] hover:bg-gray-100 ${
        active ? 'bg-gray-200 text-[#1d2327]' : 'text-[#50575e]'
      }`}
    >
      {children}
    </button>
  );
}

const Divider = () => <span className="mx-1 h-5 w-px bg-gray-300" />;

/** Editor de texto da notícia, por blocos: texto, títulos, imagens com legenda e caixas de destaque. */
export default function RichEditor({ value, onChange, newsTitle = '' }: { value: string; onChange: (html: string) => void; newsTitle?: string }) {
  const [picking, setPicking] = useState(false);
  const [cropping, setCropping] = useState<{ pos: number; src: string; orig: string | null } | null>(null);
  const sideRef = useRef<{ index: number; side: 'left' | 'right' } | null>(null); // foto escolhida para ir ao lado de outra (em vez de um bloco novo)
  // "+ bloco": aparece depois do fim do texto do bloco onde está o rato (ou o toque). `end` é o fim do bloco onde se insere.
  type Hover = { top: number; left: number; end: number; wrapW: number };
  const [hover, setHover] = useState<Hover | null>(null);
  const [menu, setMenu] = useState(false);
  const [tableMenu, setTableMenu] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const hoverRef = useRef<Hover | null>(null);
  const overBtn = useRef(false); // o rato está em cima do botão: ele não muda de sítio
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<number | null>(null);
  const lastEmitted = useRef(value);

  const editor = useEditor({
    extensions: EXTENSIONS,
    content: dropEmptyParagraphs(value),
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    // lang pt-PT: o corrector ortográfico do navegador usa o dicionário de português de Portugal.
    editorProps: { attributes: { class: 'ProseMirror', lang: 'pt-PT', spellcheck: 'true' }, ...(OECONOMICO ? { transformPastedHTML: cleanPasted } : {}) },
    onUpdate: ({ editor: e }) => {
      const html = e.getHTML();
      lastEmitted.current = html;
      onChange(html);
    },
  });

  useEffect(() => { hoverRef.current = hover; }, [hover]);

  /** Bloco (de topo) sob o rato e o sítio onde cabe o "+ bloco": logo depois do último carácter do bloco. */
  const blockAt = (clientX: number, clientY: number): Hover | null => {
    if (!editor || !wrapRef.current) return null;
    const dom = editor.view.dom as HTMLElement;
    const box = dom.getBoundingClientRect();
    const hit = editor.view.posAtCoords({ left: Math.min(Math.max(clientX, box.left + 24), box.right - 24), top: clientY });
    if (!hit) return null;
    const $pos = editor.state.doc.resolve(hit.pos);
    if ($pos.depth < 1) return null;
    const end = $pos.after(1);
    const wrap = wrapRef.current.getBoundingClientRect();
    const c = editor.view.coordsAtPos(Math.max(1, end - 1));
    return { top: c.top - wrap.top + (c.bottom - c.top - 18) / 2, left: Math.min(c.right - wrap.left + 8, wrap.width - 72), end, wrapW: wrap.width };
  };

  /** Segue o rato. Mudar para outro bloco só acontece se o rato lá ficar um instante, e nunca enquanto está no botão: ele não foge. */
  const trackBlock = (clientX: number, clientY: number) => {
    if (!editor || menu || overBtn.current) return;
    const c = blockAt(clientX, clientY);
    if (!c) return;
    const cur = hoverRef.current;
    if (!cur) { setHover(c); return; }
    if (c.end === cur.end) {
      if (timer.current) { clearTimeout(timer.current); timer.current = null; pending.current = null; }
      if (Math.abs(c.top - cur.top) > 1 || Math.abs(c.left - cur.left) > 1) setHover(c);
      return;
    }
    if (pending.current === c.end) return;
    pending.current = c.end;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      pending.current = null;
      if (!overBtn.current) setHover(c);
    }, 250);
  };

  // Menu aberto: clicar fora fecha-o.
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => { if (!boxRef.current?.contains(e.target as globalThis.Node)) { setMenu(false); setHover(null); } };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menu]);

  useEffect(() => {
    if (!tableMenu) return;
    const close = (e: MouseEvent) => { if (!tableRef.current?.contains(e.target as globalThis.Node)) setTableMenu(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [tableMenu]);

  /** Põe o cursor no fim do bloco escolhido: o bloco novo entra logo a seguir a ele. */
  const placeAfterHovered = () => {
    if (!editor || !hover) return;
    editor.commands.command(({ tr }) => {
      tr.setSelection(Selection.near(tr.doc.resolve(Math.max(1, Math.min(hover.end - 1, tr.doc.content.size))), -1));
      return true;
    });
  };

  // O texto da notícia chega depois de o editor abrir (edição, ou rascunho reposto ao voltar da galeria): carrega-o sem
  // contar como alteração. Só depois de o texto assentar (sem mudar por um instante) entra a foto escolhida na galeria,
  // no bloco onde estava o cursor ao sair.
  useEffect(() => {
    if (!editor) return;
    if (value !== lastEmitted.current) {
      lastEmitted.current = value;
      editor.commands.setContent(dropEmptyParagraphs(value || ''), { emitUpdate: false });
    }
    const t = setTimeout(() => {
      try {
        const res = sessionStorage.getItem('ec-pick-result');
        if (!res) return;
        const r = JSON.parse(res) as { target?: string; url?: string };
        if (r.target !== 'editor' || !r.url) return;
        sessionStorage.removeItem('ec-pick-result');
        let index = editor.state.doc.childCount - 1;
        let side: 'left' | 'right' | undefined;
        try {
          const p = JSON.parse(sessionStorage.getItem('ec-pick-pos') || 'null') as { index?: number; side?: 'left' | 'right' } | null;
          if (p && Number.isInteger(p.index)) index = p.index as number;
          if (p?.side === 'left' || p?.side === 'right') side = p.side;
        } catch { /* sem posição guardada: vai para o fim */ }
        sessionStorage.removeItem('ec-pick-pos');
        if (side) addSide(editor, index, side, r.url);
        else insertBlockAtIndex(editor, index, { type: 'figure', attrs: { src: r.url, alt: '' } });
      } catch { /* ignora */ }
    }, 600);
    return () => clearTimeout(t);
  }, [editor, value]);

  useEffect(() => {
    if (!editor) return;
    const dom = editor.view.dom;
    const onAdd = (e: Event) => {
      sideRef.current = (e as CustomEvent<{ index: number; side: 'left' | 'right' }>).detail;
      setPicking(true);
    };
    const onCrop = async (e: Event) => {
      const { detail } = e as CustomEvent<{ pos: number; src: string; orig: string | null }>;
      setCropping({ ...detail, orig: detail.orig || detail.src });
    };
    dom.addEventListener('ec-fig-add', onAdd);
    dom.addEventListener('ec-fig-crop', onCrop);
    return () => { dom.removeEventListener('ec-fig-add', onAdd); dom.removeEventListener('ec-fig-crop', onCrop); };
  }, [editor]);

  const applyCrop = async (rect: CropRect) => {
    const target = cropping;
    setCropping(null);
    if (!editor || !target) return;
    try {
      const source = target.orig || target.src;
      const file = await cropImage(source, rect, decodeURIComponent(source.split(/[?#]/)[0].split('/').pop() || 'foto').replace(/\.[^.]+$/, '') + '-recorte');
      // O recorte é sempre uma foto nova: a da biblioteca pode estar a ser usada noutros sítios
      const url = await uploadToLibrary(file, newsTitle);
      const orig = source;
      const node = editor.state.doc.nodeAt(target.pos);
      if (node?.type.name !== 'figure' || node.attrs.src !== target.src) return; // entretanto a foto mudou de sítio ou foi apagada
      editor.view.dispatch(editor.state.tr.setNodeMarkup(target.pos, undefined, { ...node.attrs, src: url, orig }));
    } catch (err) {
      alert((err as Error).message || 'Não foi possível recortar a foto.');
    }
  };

  if (!editor) return <div className="min-h-[400px] bg-white" />;

  const setLink = () => {
    const previous = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('Endereço da ligação (deixe vazio para remover):', previous || 'https://');
    if (url === null) return;
    if (url.trim() === '' || url.trim() === 'https://') editor.chain().focus().extendMarkRange('link').unsetLink().run();
    else editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
  };

  const headingValue = [1, 2, 3].find((level) => editor.isActive('heading', { level })) ?? 0;

  return (
    <div className="ec-editor" data-jornal={SITE_ID}>
      <div className="flex flex-wrap items-center gap-0.5 border-b border-[#ccd0d4] bg-white px-2 py-1.5">
        <AdminSelect
          value={headingValue}
          onChange={(e) => {
            const level = Number(e.target.value);
            if (level === 0) editor.chain().focus().setParagraph().run();
            else editor.chain().focus().setHeading({ level: level as 1 | 2 | 3 }).run();
          }}
          aria-label="Tipo de texto"
          className="mr-1 h-8 rounded border border-transparent bg-transparent px-1 text-[13px] text-[#50575e] hover:bg-gray-100"
        >
          <option value={0}>Normal</option>
          <option value={1}>Título 1</option>
          <option value={2}>Título 2</option>
          <option value={3}>Título 3</option>
        </AdminSelect>
        <Divider />
        <Btn title="Negrito" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}>
          <Bold className="h-4 w-4" />
        </Btn>
        <Btn title="Itálico" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}>
          <Italic className="h-4 w-4" />
        </Btn>
        <Btn title="Sublinhado" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()}>
          <UnderlineIcon className="h-4 w-4" />
        </Btn>
        <Btn title="Riscado" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()}>
          <Strikethrough className="h-4 w-4" />
        </Btn>
        <Divider />
        <Btn title="Lista com marcas" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}>
          <List className="h-4 w-4" />
        </Btn>
        <Btn title="Lista numerada" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
          <ListOrdered className="h-4 w-4" />
        </Btn>
        <Btn title="Citação" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
          <Quote className="h-4 w-4" />
        </Btn>
        <Divider />
        <div ref={tableRef} className="relative">
          <Btn title="Tabela" active={tableMenu || editor.isActive('table')} onClick={() => setTableMenu((o) => !o)}>
            <TableIcon className="h-4 w-4" />
            <ChevronDown className="ml-0.5 h-3 w-3" />
          </Btn>
          {tableMenu && (
            <div className="absolute left-0 top-9 z-30 w-40 border border-[#ccd0d4] bg-white py-0.5 shadow-lg">
              {[
                { label: 'Inserir tabela', title: 'Inserir uma tabela de 3 por 3', run: () => insertBlock(editor, NEW_TABLE) },
                ...(editor.isActive('table')
                  ? TABLE_ACTIONS.map((a) => ({ label: a.label, title: a.title, run: () => { editor.commands.focus(); a.command(editor.state, editor.view.dispatch); } }))
                  : []),
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  title={item.title}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => { item.run(); setTableMenu(false); }}
                  className="block w-full px-3 py-1.5 text-left text-[12px] leading-snug text-[#1d2327] hover:bg-gray-100"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <Btn title="Ligação" active={editor.isActive('link')} onClick={setLink}>
          <Link2 className="h-4 w-4" />
        </Btn>
        <Btn title="Imagem com legenda" onClick={() => setPicking(true)}>
          <ImageIcon className="h-4 w-4" />
        </Btn>
        <Btn
          title="Caixa de destaque (põe o texto seleccionado numa caixa; clique outra vez para tirar)"
          active={editor.isActive('callout')}
          onClick={() => editor.chain().focus().toggleWrap('callout').run()}
        >
          <StickyNote className="h-4 w-4" />
        </Btn>
        <Btn
          title="Limpar formatação"
          onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
        >
          <Eraser className="h-4 w-4" />
        </Btn>
      </div>

      <div
        ref={wrapRef}
        className="relative"
        onMouseMove={(e) => trackBlock(e.clientX, e.clientY)}
        onClick={(e) => trackBlock(e.clientX, e.clientY)}
        onMouseLeave={() => {
          if (timer.current) { clearTimeout(timer.current); timer.current = null; pending.current = null; }
          if (!menu && !overBtn.current) setHover(null);
        }}
      >
        <EditorContent editor={editor} />
        {hover && (
          <div
            ref={boxRef}
            className="absolute z-10"
            style={{ top: hover.top, left: hover.left }}
            onMouseEnter={() => { overBtn.current = true; if (timer.current) { clearTimeout(timer.current); timer.current = null; pending.current = null; } }}
            onMouseLeave={() => { overBtn.current = false; }}
          >
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setMenu((o) => !o)}
              aria-expanded={menu}
              className="rounded px-1.5 text-[11px] leading-[18px] text-[#8c8f94] hover:bg-[#f0f0f1] hover:text-[color:var(--cor-escura)]"
            >
              + bloco
            </button>
            {menu && (
              <div className={`absolute top-5 z-20 w-44 border border-[#ccd0d4] bg-white py-0.5 shadow-lg ${hover.left > hover.wrapW - 230 ? 'right-0' : 'left-0'}`}>
                {BLOCKS.map((b) => (
                  <button
                    key={b.label}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      placeAfterHovered();
                      insertBlock(editor, b.node);
                      setMenu(false);
                      overBtn.current = false;
                      setHover(null);
                    }}
                    className="block w-full px-3 py-1 text-left text-[12px] leading-snug text-[#1d2327] hover:bg-gray-100"
                  >
                    {b.label}
                  </button>
                ))}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    placeAfterHovered();
                    setMenu(false);
                    overBtn.current = false;
                    setHover(null);
                    setPicking(true);
                  }}
                  className="block w-full px-3 py-1 text-left text-[12px] leading-snug text-[#1d2327] hover:bg-gray-100"
                >
                  Imagem com legenda
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {cropping && <CropDialog src={cropping.orig || cropping.src} onConfirm={applyCrop} onClose={() => setCropping(null)} />}

      {picking && (
        <ImageChooser
          title="Inserir imagem"
          newsTitle={newsTitle}
          target="editor"
          onBeforeLeave={() => {
            try { sessionStorage.setItem('ec-pick-pos', JSON.stringify(sideRef.current ?? { index: cursorBlockIndex(editor) })); } catch { /* sem armazenamento */ }
            window.dispatchEvent(new Event('ec-news-save-draft'));
          }}
          onClose={() => { setPicking(false); sideRef.current = null; }}
          onChoose={async (img) => {
            // Na imagem dentro do texto espera-se o endereço final (curto): assim o texto nunca guarda um endereço temporário.
            try {
              const url = img.uploading ? await img.uploading : img.url;
              if (sideRef.current) addSide(editor, sideRef.current.index, sideRef.current.side, url);
              else insertBlock(editor, { type: 'figure', attrs: { src: url, alt: '' } });
              sideRef.current = null;
            } catch {
              alert('Não foi possível enviar a foto. Tente de novo.');
            }
          }}
        />
      )}
    </div>
  );
}
