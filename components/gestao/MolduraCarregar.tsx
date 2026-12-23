/** Espera dentro da moldura do painel: barra lateral e cabeçalho no sítio, o aviso na zona do conteúdo. */
export default function MolduraCarregar({ texto }: { texto: string }) {
  return (
    <main className="flex min-h-screen bg-cream">
      <div aria-hidden className="hidden lg:block shrink-0 bg-navy-900" style={{ width: "var(--lateral-actual, 260px)" }} />
      <div className="flex-1 flex flex-col">
        <div aria-hidden className="h-16 bg-navy-900" />
        <p role="status" className="flex-1 flex items-center justify-center p-6 text-sm text-navy-900/60">{texto}</p>
      </div>
    </main>
  );
}
