"use client";

import { Suspense, useEffect, useState } from "react";
import { Book } from "lucide-react";
import BibliotecaCursoClient from "@/components/BibliotecaCursoClient";
import { CURSOS_BIBLIOTECA, type CursoBibliotecaCodigo } from "@/lib/producao-cientifica";

export type SeccaoBiblioteca = `bib-${CursoBibliotecaCodigo}`;
const cursoDa = (seccao: string) => CURSOS_BIBLIOTECA.find((c) => `bib-${c.codigo}` === seccao);
export const tituloBiblioteca = (seccao: string) => (cursoDa(seccao) ? `Biblioteca — ${cursoDa(seccao)!.titulo}` : "");

/** Menu «Biblioteca» dos painéis do estudante e do docente, com os cursos como submenus */
export default function MenuBiblioteca({ seccao, recolhida, onEscolher, outroAberto = false, aoAbrir }: { seccao: string; recolhida: boolean; onEscolher: (s: SeccaoBiblioteca) => void; outroAberto?: boolean; aoAbrir?: () => void }) {
  const [aberto, setAberto] = useState(false);
  const activo = Boolean(cursoDa(seccao));
  // Só um menu aberto de cada vez
  useEffect(() => {
    if (!cursoDa(seccao)) setAberto(false);
  }, [seccao]);
  useEffect(() => {
    if (outroAberto) setAberto(false);
  }, [outroAberto]);
  return (
    <div>
      <button
        type="button"
        title="Biblioteca"
        aria-expanded={aberto}
        onClick={() => (recolhida ? onEscolher(`bib-${CURSOS_BIBLIOTECA[0].codigo}`) : (aberto || aoAbrir?.(), setAberto(!aberto)))}
        className={`w-full flex items-center gap-3 ${recolhida ? "lg:justify-center lg:px-0 px-5" : "px-5"} py-2.5 text-sm leading-snug font-bold text-left transition-colors ${activo ? "relative text-sky-300 before:absolute before:inset-y-0 before:left-0 before:w-1.5 before:rounded-r-md before:bg-sky-300" : "text-white/70 hover:text-white"}`}
      >
        <Book size={21} className="shrink-0" />
        {!recolhida && <span className="truncate">Biblioteca</span>}
      </button>
      {aberto && !recolhida && (
        <div className="relative bg-black/20 py-0.5">
          <div className="absolute left-[26px] top-1 bottom-1 w-px bg-white/10" />
          {CURSOS_BIBLIOTECA.map((c) => {
            const escolhido = seccao === `bib-${c.codigo}`;
            return (
              <button
                key={c.codigo}
                type="button"
                title={c.titulo}
                onClick={() => onEscolher(`bib-${c.codigo}`)}
                className={`relative w-full flex items-center gap-3 pl-11 pr-3 py-2 text-xs text-left transition-colors ${escolhido ? "text-sky-300 font-bold" : "text-white/60 hover:bg-white/5 hover:text-white"}`}
              >
                {escolhido && <div className="absolute left-[26px] top-1/2 -translate-y-1/2 h-4 w-[2px] bg-sky-300" />}
                <Book size={13} className="shrink-0" />
                <span>{c.titulo}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** O acervo de um curso, o mesmo da página pública, dentro do painel */
export function BibliotecaNoPainel({ seccao }: { seccao: string }) {
  const curso = cursoDa(seccao);
  if (!curso) return null;
  return (
    <Suspense fallback={<p className="text-sm text-navy-900/50">A carregar…</p>}>
      <BibliotecaCursoClient key={curso.codigo} curso={curso} noPainel />
    </Suspense>
  );
}
