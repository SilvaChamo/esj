import { Node } from '@tiptap/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { Command } from '@tiptap/pm/state';
import { findTable, tableEditing } from '@tiptap/pm/tables';
const SITE_ID: string = 'esj';

const ROLES: Record<string, string> = { table: 'table', tableRow: 'row', tableCell: 'cell', tableHeader: 'header_cell' };
export const TABLE_STYLE = 'width:100%;border-collapse:collapse;margin:8px 0;font-size:15px';
export const CELL_STYLE = { td: 'border:1px solid #ddd;padding:8px', th: `background:${SITE_ID === 'oeconomico' ? '#faf6ee' : '#f4f4f4'};border:1px solid #ddd;padding:8px;text-align:left;font-size:16px` };

const keep = { default: null as string | null };

const normal = (css: string) => {
  const el = document.createElement('div');
  el.style.cssText = css;
  return el.style.cssText;
};
const isStandard = (style: string | null) => !!style && Object.values(CELL_STYLE).some((s) => normal(s) === normal(style));

export const keepTableLook = (command: Command): Command => (state, dispatch) =>
  command(state, dispatch && ((tr) => {
    const table = findTable(tr.selection.$anchor);
    if (table) {
      const cells: Array<[number, PMNode]> = [];
      table.node.descendants((node, pos) => {
        if (node.type.name !== 'tableCell' && node.type.name !== 'tableHeader') return true;
        cells.push([table.start + pos, node]);
        return false;
      });
      if (cells.some(([, node]) => isStandard(node.attrs.style))) {
        cells.forEach(([pos, node]) => {
          if (!node.attrs.style || isStandard(node.attrs.style)) tr.setNodeAttribute(pos, 'style', CELL_STYLE[node.type.name === 'tableHeader' ? 'th' : 'td']);
        });
      }
    }
    dispatch(tr);
  }));

const Table = Node.create({
  name: 'table',
  group: 'block',
  content: 'tableRow+',
  isolating: true,
  addAttributes: () => ({ style: keep }),
  parseHTML: () => [{ tag: 'table' }],
  renderHTML: ({ HTMLAttributes }) => ['table', HTMLAttributes, ['tbody', 0]],
  addProseMirrorPlugins: () => [tableEditing()],
  extendNodeSchema: (extension) => (ROLES[extension.name] ? { tableRole: ROLES[extension.name] } : {}),
});

const Row = Node.create({
  name: 'tableRow',
  content: '(tableCell | tableHeader)*',
  addAttributes: () => ({
    style: {
      ...keep,
      parseHTML: (el: HTMLElement) => el.getAttribute('style') || (el.parentElement?.tagName === 'THEAD' ? el.parentElement.getAttribute('style') : null),
    },
  }),
  parseHTML: () => [{ tag: 'tr' }],
  renderHTML: ({ HTMLAttributes }) => ['tr', HTMLAttributes, 0],
});

const span = (name: 'colspan' | 'rowspan') => ({
  default: 1,
  renderHTML: (attrs: Record<string, number>) => (attrs[name] > 1 ? { [name]: attrs[name] } : {}),
});

const cell = (name: string, tag: 'td' | 'th') =>
  Node.create({
    name,
    content: 'block+',
    isolating: true,
    addAttributes: () => ({
      colspan: span('colspan'),
      rowspan: span('rowspan'),
      colwidth: { default: null, rendered: false, parseHTML: () => null },
      style: keep,
    }),
    parseHTML: () => [{ tag }],
    renderHTML: ({ HTMLAttributes }) => [tag, HTMLAttributes, 0],
  });

export const TABLE_EXTENSIONS = [Table, Row, cell('tableCell', 'td'), cell('tableHeader', 'th')];

const newRow = (type: string, style: string) => ({ type: 'tableRow', content: Array.from({ length: 3 }, () => ({ type, attrs: { style }, content: [{ type: 'paragraph' }] })) });

export const NEW_TABLE = {
  type: 'table',
  attrs: { style: TABLE_STYLE },
  content: [newRow('tableHeader', CELL_STYLE.th), newRow('tableCell', CELL_STYLE.td), newRow('tableCell', CELL_STYLE.td)],
};
