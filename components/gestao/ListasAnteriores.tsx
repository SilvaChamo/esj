"use client";

import { useEffect, useState } from "react";
import Select from "@/components/Select";
import { apelidoNome, codigoCurso, separarNome } from "@/lib/admissao";
import { CURSOS_DOCENCIA } from "@/lib/docencia";
import { semestreDeCalendario } from "@/lib/propinas";
import type { LinhaLista } from "@/lib/listas";

const REGIMES = [
  { valor: "diurno", label: "Laboral" },
  { valor: "pos-laboral", label: "Pós-laboral" },
];
const ESTADO: Record<string, string> = { trancado: "Trancou", desistiu: "Desistiu" };

/** Anos que ficam no menu Estudante, contando o actual; os mais antigos passam para o arquivo */
export const ANOS_NO_MENU = 4;

/** Lista guardada de um ano lectivo; sem «ano», é o arquivo, com selector de anos */
export default function ListasAnteriores({ ano, abrirFicha }: { ano?: number; abrirFicha: (numero: string) => void }) {
  const [anos, setAnos] = useState<number[]>([]);
  const [escolhido, setEscolhido] = useState("");
  const [linhas, setLinhas] = useState<LinhaLista[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [curso, setCurso] = useState("");
  const [regime, setRegime] = useState("");
  const [busca, setBusca] = useState("");
  const pedido = ano ?? Number(escolhido || anos[0] || 0);

  useEffect(() => {
    if (ano) return;
    const limite = semestreDeCalendario().anoLectivo - ANOS_NO_MENU;
    fetch("/api/propinas?listas=1", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => setAnos((j.anos as number[]).filter((a) => a <= limite)))
      .catch(() => setFalhou(true));
  }, [ano]);

  useEffect(() => {
    setLinhas(null);
    if (!pedido) return;
    fetch(`/api/propinas?lista=${pedido}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => setLinhas(j.linhas))
      .catch(() => setFalhou(true));
  }, [pedido]);

  const termo = busca.trim().toLowerCase();
  const visiveis = (linhas ?? [])
    .filter((l) => (!curso || l.curso === curso) && (!regime || l.regime === regime))
    .filter((l) => !termo || `${l.numero} ${l.nome}`.toLowerCase().includes(termo))
    .map((l) => ({ ...l, apelido: separarNome(l.nome).apelido }))
    .sort((a, b) => a.apelido.localeCompare(b.apelido, "pt", { sensitivity: "base" }));

  return (
    <div className="w-full space-y-6">
      <div className={`lg:sticky lg:top-16 z-20 -mx-4 sm:-mx-5 -mt-4 sm:-mt-5 bg-navy-50 border-b border-navy-100 !px-4 sm:!px-5 !py-5 grid gap-3 sm:grid-cols-2 ${ano ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
        {!ano && (
          <Select aria-label="Ano lectivo" className="esj-field" value={String(pedido || "")} onChange={(e) => setEscolhido(e.target.value)}>
            {!anos.length && <option value="">Sem anos arquivados</option>}
            {anos.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </Select>
        )}
        <Select aria-label="Curso" className="esj-field" value={curso} onChange={(e) => setCurso(e.target.value)}>
          <option value="">Todos os cursos</option>
          {CURSOS_DOCENCIA.map((c) => (
            <option key={c.slug} value={c.slug}>{c.titulo}</option>
          ))}
        </Select>
        <Select aria-label="Regime" className="esj-field" value={regime} onChange={(e) => setRegime(e.target.value)}>
          <option value="">Todos os regimes</option>
          {REGIMES.map((r) => (
            <option key={r.valor} value={r.valor}>{r.label}</option>
          ))}
        </Select>
        <input type="search" aria-label="Pesquisa" className="esj-field campo-busca" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome ou número" />
      </div>

      {!visiveis.length ? (
        <div className="gestao-list-card px-5 py-8 text-center text-navy-900/50 text-xs">
          {falhou ? "Não foi possível carregar a lista" : pedido && !linhas ? "" : linhas?.length ? "Nenhum estudante encontrado" : ano ? `Não há lista guardada de ${ano}` : "Ainda não há listas no arquivo"}
        </div>
      ) : (
        <div className="gestao-list-card !overflow-x-auto">
          <table className="pauta-tabela w-full min-w-[960px] text-[11px] [&_tr>*:nth-child(-n+2)]:border-r [&_tr>*]:border-[#d7e1ec] [&_tr>*]:!px-1.5 [&_tr>*:not(:nth-child(3))]:w-px">
            <thead>
              <tr className="gestao-list-header text-left">
                {["#", "Nº", "Nome completo", "Curso", "Regime", "Ano", "Estado", "Propinas", "Acções"].map((c) => (
                  <th key={c} className={`px-1 py-2 whitespace-nowrap${c === "#" ? " col-n" : ""}${c === "Acções" ? " !text-center" : ""}`}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visiveis.map((l, i) => (
                <tr key={l.numero} className={`gestao-list-row [&.gestao-list-row]:text-[11px] ${i % 2 ? "[&.gestao-list-row]:bg-[#f6f9fc]" : "[&.gestao-list-row]:bg-white"}`}>
                  <td className="px-1 py-2 text-center font-mono text-navy-900/40">{i + 1}</td>
                  <td className="px-1 py-2 font-mono font-bold text-sky whitespace-nowrap">{l.numero}</td>
                  <td className="px-1 py-2 text-navy-900 whitespace-nowrap">{apelidoNome(l.nome)}</td>
                  <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{codigoCurso(CURSOS_DOCENCIA.find((c) => c.slug === l.curso)?.titulo ?? l.curso) || "—"}</td>
                  <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{REGIMES.find((r) => r.valor === l.regime)?.label || "—"}</td>
                  <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{l.ano ? `${l.ano}º` : "—"}</td>
                  <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{ESTADO[l.matricula] ?? "Activo"}</td>
                  <td className={`px-1 py-2 whitespace-nowrap font-semibold ${l.regularizado ? "text-leaf" : "text-crimson"}`}>{l.regularizado ? "Regularizado" : "Em falta"}</td>
                  <td className="px-1 py-0 !text-center whitespace-nowrap">
                    <button type="button" onClick={() => abrirFicha(l.numero)} className="text-[11px] font-bold text-sky hover:underline">VER</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
