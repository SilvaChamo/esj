import Link from 'next/link';

/** Só 3 números (a actual e as vizinhas) mais o total, que fica sempre visível: o tamanho nunca muda ao avançar. */
function slots(page: number, pages: number): (number | '…' | '')[] {
  if (pages <= 5) return Array.from({ length: pages }, (_, i) => i + 1);
  const s = Math.min(Math.max(page - 1, 1), pages - 3);
  const w = [s, s + 1, s + 2];
  return [...w, w[2] >= pages - 1 ? '' : '…', pages];
}

// Largura fixa que cabe 4 dígitos.
const box = 'flex h-8 w-9 items-center justify-center border text-[12px] sm:w-10 sm:text-[13px]';
const idle = `${box} border-neutral-200 bg-white text-neutral-600`;
const link = `${idle} hover:border-[#159bdb] hover:text-[#159bdb]`;

/** Paginação centrada: com `href` são ligações (páginas do site), com `onPage` são botões (listas do painel). */
export default function Paginacao({ page, pages, total, unit = 'notícias', href, onPage }: { page: number; pages: number; total?: number; unit?: string; href?: (n: number) => string; onPage?: (n: number) => void }) {
  if (pages <= 1 && total === undefined) return null;
  const item = (n: number, label: React.ReactNode, aria: string, current = false, off = false) => {
    if (off) return <span key={aria} className={`${idle} opacity-40`}>{label}</span>;
    const cls = current ? `${box} border-[#159bdb] bg-[#159bdb] font-bold text-white` : link;
    return href
      ? <Link key={aria} href={href(n)} aria-label={aria} aria-current={current ? 'page' : undefined} className={cls}>{label}</Link>
      : <button key={aria} type="button" aria-label={aria} aria-current={current ? 'page' : undefined} onClick={() => onPage?.(n)} className={cls}>{label}</button>;
  };
  return (
    <div className="my-6" style={{ fontFamily: 'Georgia, serif' }}>
      {pages > 1 && (
        <nav className="flex items-center justify-center gap-1" aria-label="Páginas">
          {item(page - 1, '←', 'Página anterior', false, page <= 1)}
          {slots(page, pages).map((x, i) => x === '…' ? <span key={`e${i}`} className={idle}>…</span> : x === '' ? <span key={`e${i}`} className={`${box} border-transparent`} /> : item(x, x, `Página ${x}`, x === page))}
          {item(page + 1, '→', 'Página seguinte', false, page >= pages)}
        </nav>
      )}
      {total !== undefined && (
        <p className="mt-2 text-center text-[12px] text-neutral-500">
          {pages > 1 && <>Página {page} de {pages.toLocaleString('pt-BR')} · </>}
          <b className="text-neutral-700">{total.toLocaleString('pt-BR')}</b> {total === 1 ? unit.replace(/s$/, '') : unit}
        </p>
      )}
    </div>
  );
}
