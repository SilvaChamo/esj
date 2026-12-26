"use client";

import BaixarPdf from "@/components/BaixarPdf";
import { useState } from "react";

export type LugarExame = {
  protocolo: string;
  nome: string;
  curso: string | null;
  regime: string | null;
  escola: string;
  juri: string;
  sala: string;
};

export default function PautaExames({ lugares }: { lugares: LugarExame[] }) {
  const [busca, setBusca] = useState("");
  const termo = busca.trim().toLowerCase();
  const visiveis = termo
    ? lugares.filter((l) => `${l.nome} ${l.protocolo}`.toLowerCase().includes(termo))
    : lugares;

  return (
    <section className="mx-auto max-w-7xl px-4 py-6 md:py-8">
      <div className="flex items-center gap-3 mb-5">
      <input
        type="search"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        aria-label="Procurar por nome ou número de candidatura"
        placeholder="Nome ou número de candidatura"
        className="esj-field campo-busca min-w-0 max-w-md"
      />
      {visiveis.length > 0 && (
        <BaixarPdf
          titulo="Pauta de exames de admissão"
          colunas={["Nº Candidatura", "Nome", "Curso", "Regime", "Escola", "Júri", "Sala"]}
          linhas={visiveis.map((l) => [l.protocolo, l.nome, l.curso ?? "-", l.regime === "Diurno" ? "Laboral" : l.regime ?? "-", l.escola, l.juri, l.sala])}
        />
      )}
      </div>
      <div className="bg-white border border-navy-100 overflow-x-auto">
        {visiveis.length === 0 ? (
          <p className="p-8 text-center text-sm md:text-base text-navy-900/70">
            {lugares.length === 0 ? "A pauta de exames ainda não foi publicada" : "Nenhum candidato encontrado"}
          </p>
        ) : (
          <table className="pauta-tabela w-full min-w-[720px] text-left text-xs text-navy-900 border-collapse">
            <thead>
              <tr className="bg-cream/70 border-b border-navy-100 text-[11px] font-bold uppercase tracking-wider text-navy-900/70">
                {["Nº Candidatura", "Nome", "Curso", "Regime", "Escola", "Júri", "Sala"].map((t) => (
                  <th key={t} className="px-2 py-2.5 whitespace-nowrap">{t}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-100">
              {visiveis.map((l, i) => (
                <tr key={l.protocolo} className={i % 2 === 1 ? "bg-slate-100/70" : "bg-white"}>
                  <td className="px-2 py-2 font-mono whitespace-nowrap">{l.protocolo}</td>
                  <td className="px-2 py-2 font-semibold">{l.nome}</td>
                  <td className="px-2 py-2">{l.curso}</td>
                  <td className="px-2 py-2">{l.regime === "Diurno" ? "Laboral" : l.regime}</td>
                  <td className="px-2 py-2">{l.escola}</td>
                  <td className="px-2 py-2">{l.juri}</td>
                  <td className="px-2 py-2">{l.sala}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
