"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import VoltarBanner from "@/components/VoltarBanner";

export default function BannerInteriorRodape({
  children,
  actions,
  busca = true,
  compact,
  imagem,
  voltar = true,
  secao,
}: {
  children: ReactNode;
  actions?: ReactNode;
  busca?: boolean;
  compact?: boolean;
  imagem?: string;
  voltar?: boolean;
  /** Limita a pesquisa deste banner à secção do site onde se encontra (ex: "Notícias"). */
  secao?: string;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Abrir: a barra limpa-se, o ícone desliza para a direita e só depois o campo cresce para a esquerda.
  // Fechar: o quadrado vira, o campo recolhe, o ícone volta e o resto reaparece.
  const lupaRef = useRef<HTMLButtonElement>(null);
  const [lupa, setLupa] = useState({ desvio: 0, topo: 8 });

  useEffect(() => {
    if (!aberto) return;
    const medir = () => {
      const b = lupaRef.current;
      const barra = b?.offsetParent as HTMLElement | null;
      if (!b || !barra) return;
      setLupa({ desvio: barra.clientWidth - 16 - (b.offsetLeft + b.offsetWidth), topo: b.offsetTop });
    };
    medir();
    window.addEventListener("resize", medir);
    const t = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 1000);
    return () => {
      window.removeEventListener("resize", medir);
      clearTimeout(t);
    };
  }, [aberto]);

  const fechar = () => {
    setAberto(false);
  };

  const pesquisar = () => {
    const q = query.trim();
    if (!q) return;
    const secaoParam = secao ? `&secao=${encodeURIComponent(secao)}` : "";
    router.push(`/busca?q=${encodeURIComponent(q)}${secaoParam}`);
    fechar();
  };

  // O resto da barra sai de imediato ao abrir e só volta depois de o ícone regressar
  const resto = `transition-[opacity,visibility] duration-200 motion-reduce:transition-none motion-reduce:delay-0 ${
    aberto ? "invisible opacity-0" : "delay-[1500ms]"
  }`;

  return (
    <>
      <section
        className={`relative overflow-hidden text-white ${
          imagem
            ? "bg-navy-900"
            : "bg-gradient-to-br from-navy-900 from-0% via-navy-900 via-60% to-sky-700"
        }`}
      >
        {imagem ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imagem}
              alt=""
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-navy-900/95 via-navy-900/70 to-navy-900/40" />
          </>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src="/Bg1.webp"
            alt=""
            aria-hidden="true"
            style={{ position: "absolute", bottom: 0, left: 0, right: 0, width: "100%", opacity: 0.1, pointerEvents: "none" }}
            className="pointer-events-none select-none absolute inset-x-0 bottom-0 w-full opacity-10"
          />
        )}
        <div className="relative z-[1] mx-auto max-w-7xl px-4 py-3 md:py-4">
          <div className={compact && !imagem ? "" : `flex flex-col justify-center ${imagem ? "min-h-[168px]" : "min-h-[112px]"}`}>
            {children}
          </div>
        </div>
      </section>

      {voltar || busca || actions ? (
        <div className="bg-[#081429] text-white">
          <div className="relative mx-auto max-w-7xl px-4 py-2 flex flex-nowrap items-center gap-2 sm:gap-3">
            {voltar ? (
              <div
                className={`min-w-8 flex-1 [container-type:inline-size] transition-[opacity,visibility] duration-200 motion-reduce:transition-none ${
                  aberto ? "max-md:invisible max-md:opacity-0" : "max-md:delay-[1500ms] motion-reduce:delay-0"
                }`}
              >
                <VoltarBanner className="mt-0" />
              </div>
            ) : null}
            <div className="ml-auto flex shrink-0 items-center justify-end gap-2 sm:gap-3">
              {busca ? (
                <button
                  ref={lupaRef}
                  type="button"
                  aria-label={aberto ? "Fechar pesquisa" : "Abrir pesquisa"}
                  aria-expanded={aberto}
                  onClick={() => {
                    if (!aberto) setQuery("");
                    setAberto(!aberto);
                  }}
                  style={{ transform: `translateX(${aberto ? lupa.desvio : 0}px)` }}
                  className={`group relative flex h-8 w-8 shrink-0 items-center justify-center text-white hover:text-crimson transition-[transform,color] duration-500 ease-out motion-reduce:transition-none motion-reduce:delay-0 ${
                    aberto ? "" : "delay-1000"
                  }`}
                >
                  <span
                    aria-hidden
                    className={`pointer-events-none absolute inset-0 border transition-transform duration-500 ease-out will-change-transform group-hover:border-crimson ${
                      aberto
                        ? "-rotate-90 border-crimson"
                        : "rotate-0 border-white/40"
                    }`}
                  />
                  <Search size={16} className="relative z-[1]" />
                </button>
              ) : null}
              {actions ? <div className={`flex justify-end gap-2 sm:gap-3 [&>*]:whitespace-nowrap max-sm:[&>*]:px-3 ${resto}`}>{actions}</div> : null}
            </div>
            {busca ? (
              <form
                aria-hidden={!aberto}
                style={{ top: lupa.topo, width: aberto ? "min(28rem, calc(100% - 72px))" : 0 }}
                className={`absolute right-[56px] flex h-8 items-center gap-2 overflow-hidden bg-white transition-[width,opacity,padding] delay-500 duration-500 ease-out motion-reduce:delay-0 motion-reduce:transition-none ${
                  aberto ? "px-3 opacity-100" : "pointer-events-none px-0 opacity-0"
                }`}
                onSubmit={(e) => {
                  e.preventDefault();
                  pesquisar();
                }}
              >
                <label className="sr-only" htmlFor="esj-banner-busca">
                  Pesquisar no site
                </label>
                <input
                  id="esj-banner-busca"
                  ref={inputRef}
                  type="search"
                  tabIndex={aberto ? 0 : -1}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") fechar();
                  }}
                  placeholder="Pesquisar no site…"
                  className="min-w-0 flex-1 bg-transparent text-[13px] text-navy-900 outline-none placeholder:text-navy-900/40"
                />
                <button
                  type="submit"
                  tabIndex={aberto ? 0 : -1}
                  className="shrink-0 text-xs font-bold tracking-wide text-navy-900 hover:text-sky transition-colors"
                >
                  BUSCAR
                </button>
              </form>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
