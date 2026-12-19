'use client';

import { X } from 'lucide-react';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

const CSS = `body{margin:0;font-family:Georgia,serif;color:#222;font-size:14px;line-height:1.7}
article{max-width:720px;margin:0 auto;padding:20px 16px}
small{color:#159BDB;font-weight:700;text-transform:uppercase;font-size:11px}
h1{font-size:22px;line-height:1.35;margin:8px 0}time{color:#666;font-size:12px}
img{max-width:100%;height:auto}figure{position:relative;margin:14px 0}figure img{display:block;width:100%}
figcaption{position:absolute;right:0;bottom:0;left:0;max-height:100%;overflow:auto;font-size:12px;font-style:italic;line-height:1.5;text-align:center;color:#fff;padding:6px 12px;background:rgba(0,0,0,.55);backdrop-filter:blur(4px);text-shadow:0 1px 2px rgba(0,0,0,.8)}
figcaption:empty{display:none}
.ec-fig-left,.ec-img-left{float:left;margin:4px 14px 10px 0}.ec-fig-right,.ec-img-right{float:right;margin:4px 0 10px 14px}
.ec-img-center{display:block;margin:14px auto}.ec-fig-row{display:flex;flex-wrap:wrap;gap:8px}
.ec-callout{background:#f3f7fb;border-left:4px solid #159BDB;padding:10px 14px}
@media (max-width:767px){.ec-fig-left,.ec-fig-right,.ec-img-left,.ec-img-right{float:none;display:block;width:100%!important;margin:14px auto}.ec-fig-row{flex-direction:column}}`;

/**
 * Pré-visualização do que está escrito, mesmo por gravar. A moldura não deixa correr scripts: o texto da notícia
 * (pode vir de um contribuidor) nunca executa nada com a sessão de quem o abre.
 */
export default function NewsPreview({ title, category, date, summary, content, image, caption, onClose }: {
  title: string; category: string; date: string; summary: string; content: string; image: string; caption: string; onClose: () => void;
}) {
  const doc = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${CSS}</style><article>
<small>${esc(category)}</small><h1>${esc(title || 'Sem título')}</h1><time>${new Date(date).toLocaleDateString('pt-PT')}</time>
${image ? `<figure class="capa"><img src="${esc(image)}" alt="">${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>` : ''}
${summary ? `<p><strong>${esc(summary)}</strong></p>` : ''}${content}</article>`;
  return (
    <div className="fixed inset-0 z-[400] flex flex-col bg-white" role="dialog" aria-modal="true" aria-label="Pré-visualização da notícia" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="flex shrink-0 items-center justify-between border-b border-[#ccd0d4] px-4 py-2">
        <h2 className="text-[14px] font-semibold text-[#1d2327]">Pré-visualização</h2>
        <button type="button" autoFocus onClick={onClose} className="p-1.5 text-gray-500 hover:text-[#1d2327]" aria-label="Fechar"><X className="h-5 w-5" /></button>
      </div>
      <iframe title="Notícia" sandbox="allow-same-origin" srcDoc={doc} className="min-h-0 w-full flex-1 border-0" />
    </div>
  );
}
