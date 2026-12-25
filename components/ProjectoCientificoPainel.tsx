"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { CURSOS_BIBLIOTECA, labelTipo, type ProjectoCientifico } from "@/lib/producao-cientifica";
import LeitorDocumento from "@/components/LeitorDocumento";

function Dados({ titulo, linhas }: { titulo: string; linhas: [string, string | number | undefined][] }) {
  return (
    <section>
      <p className="text-[11px] font-bold uppercase tracking-widest text-sky">{titulo}</p>
      <dl className="mt-3 space-y-3">
        {linhas.map(([rotulo, valor]) => (
          <div key={rotulo}>
            <dt className="text-[11px] text-navy-900/50">{rotulo}</dt>
            <dd className="text-xs font-semibold text-navy-900 break-words">{valor || "—"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Leitura de um projecto em ecrã inteiro: os dados à esquerda, o documento à direita */
export default function ProjectoCientificoPainel({ projecto: p, onClose }: { projecto: ProjectoCientifico; onClose: () => void }) {
  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", tecla);
    return () => {
      document.body.style.overflow = antes;
      document.removeEventListener("keydown", tecla);
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[400] bg-white flex flex-col lg:flex-row" role="dialog" aria-modal="true" aria-label={p.titulo}>
      <aside className="shrink-0 max-h-[40%] lg:max-h-none lg:w-72 overflow-y-auto border-b lg:border-b-0 lg:border-r border-navy-100 p-5 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <p className="font-serif text-sm font-bold text-navy-900">{p.titulo}</p>
          <button type="button" onClick={onClose} aria-label="Fechar" title="Fechar" className="shrink-0 text-navy-900/60 hover:text-crimson">
            <X size={18} />
          </button>
        </div>
        <Dados
          titulo="Estudante"
          linhas={[
            ["Autor(es)", p.autores.join(", ")],
            ["N.º de estudante", p.numeroEstudante],
            ["Curso", CURSOS_BIBLIOTECA.find((c) => c.codigo === p.curso)?.titulo],
            ["Ano de defesa", p.ano],
            ["Tipo de trabalho", labelTipo(p.tipo)],
            ["Ramos", p.ramos],
            ["Resumo", p.resumo],
          ]}
        />
        <div className="border-t border-navy-100 pt-5">
          <Dados
            titulo="Docentes"
            linhas={[
              ["Tutor", p.tutor],
              ["Avaliador", p.avaliador],
            ]}
          />
        </div>
      </aside>
      <div className="flex-1 min-w-0 min-h-0">
        {p.ficheiro ? (
          <LeitorDocumento url={p.ficheiro} title={p.titulo} modo="modal" onClose={onClose} />
        ) : (
          <p className="px-6 py-16 text-center text-sm text-navy-900/55">O ficheiro deste trabalho ainda não está disponível para leitura</p>
        )}
      </div>
    </div>,
    document.body
  );
}
