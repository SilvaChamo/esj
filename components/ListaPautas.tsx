"use client";

import type { PautaResumo } from "@/lib/notas";
import { TIPOS, tituloDoCurso } from "@/components/gestao/PautasAcademicas";

export const chavePauta = (p: PautaResumo) => [p.anoLectivo, p.curso, p.regime, p.tipoPauta, p.cadeiraCodigo].join("|");
const chave = chavePauta;

/** Lista de pautas, igual na Direcção e no portal do estudante */
export default function ListaPautas({ pautas, busy = false, onAbrir, semEstudantes }: { pautas: PautaResumo[]; busy?: boolean; onAbrir: (p: PautaResumo) => void; semEstudantes?: boolean }) {
  return (
        <div className="gestao-list-card overflow-x-auto">
          <table className={`pauta-tabela lista-pautas w-full min-w-[960px] text-[11px] [&_tr>*:nth-child(-n+2)]:border-r [&_tr>*]:border-[#d7e1ec] [&_tr>*]:!px-[15px] [&_tr>*:first-child]:!px-2.5 [&_tr>*]:w-px [&_tr>*:nth-child(3)]:!w-auto [&_tr>*:nth-child(n+4)]:!pl-[7px] [&_tr>*:nth-child(n+4):not(:last-child)]:!pr-[8px] ${semEstudantes ? "[&_tr>*:nth-child(7)]:!text-center [&_tr>*:nth-child(8)]:!text-center" : ""}`}>
            <thead>
              <tr className="gestao-list-header text-left">
                {["#", "Código", "Cadeira", "Pauta", "Curso", "Regime", "Ano", "Semestre", ...(semEstudantes ? [] : ["Estudantes"]), "Estado"].map((c) => (
                  <th key={c} className={`px-1 py-2 whitespace-nowrap${c === "#" ? " col-n" : ""}`}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pautas.map((p, i) => (
                <tr
                  key={chave(p)}
                  onClick={() => !busy && onAbrir(p)}
                  className={`gestao-list-row [&.gestao-list-row]:text-[11px] cursor-pointer [&.gestao-list-row:hover]:bg-[#edf6fb] ${
                    i % 2 ? "[&.gestao-list-row]:bg-[#f6f9fc]" : "[&.gestao-list-row]:bg-white"
                  }`}
                >
                  <td className="px-1 py-2 text-center font-mono text-navy-900/40">{i + 1}</td>
                  <td className="px-1 py-2 font-mono font-bold text-sky whitespace-nowrap">{p.cadeiraCodigo}</td>
                  <td className="px-1 py-2 text-navy-900 whitespace-nowrap">
                    <button type="button" disabled={busy} className="text-left hover:underline disabled:opacity-60">{p.cadeiraNome}</button>
                  </td>
                  {[TIPOS[p.tipoPauta], tituloDoCurso(p.curso), p.regime === "diurno" ? "Laboral" : "Pós-laboral", `${p.ano}º`, `${p.semestre}º`, ...(semEstudantes ? [] : [p.total])].map((v, k) => (
                    <td key={k} className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{v}</td>
                  ))}
                  <td className={`px-1 py-2 whitespace-nowrap font-semibold ${p.publicadas < p.total ? "text-amber-600" : "text-leaf"}`}>
                    {p.publicadas < p.total ? "Por aprovar" : `Aprovada${p.assinadaEm ? ` a ${new Date(p.assinadaEm).toLocaleDateString("pt-PT")}` : ""}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
  );
}
