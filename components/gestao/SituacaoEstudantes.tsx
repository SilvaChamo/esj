"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { CURSOS_DOCENCIA } from "@/lib/docencia";
import { NIVEIS, separarNome } from "@/lib/admissao";
import { apelidoNome, codigoCurso } from "@/lib/admissao";
import { estadoReal, listarSituacaoCompleta, type EstudanteSituacao } from "@/lib/situacao";
import {
  cmsError,
  isMissingTable,
} from "@/lib/cms";
import SchemaInstall from "@/components/gestao/SchemaInstall";
import Select from "@/components/Select";

const REGIMES = [
  { valor: "diurno", label: "Laboral" },
  { valor: "pos-laboral", label: "Pós-laboral" },
];

export type FiltroEstado = "desistiu" | "trancado" | "falta" | "defendeu" | "naodefendeu";

/** Uma só lista com tudo sobre cada estudante; ao clicar numa linha abre-se a ficha dele. */
export default function SituacaoEstudantes({
  onAction,
  pesquisa,
  estado,
  comEstado,
  abrirFicha,
  so,
  embutido,
}: {
  onAction: (m: string) => void;
  /** Sem ela, a lista traz o seu próprio campo de pesquisa. */
  pesquisa?: string;
  estado?: FiltroEstado;
  /** Mostra a coluna do ponto de situação (menu Estudante). */
  comEstado?: boolean;
  abrirFicha: (numero: string) => void;
  /** Só estes números (um ano lectivo) */
  so?: Set<string>;
  /** Dentro de outra página: a barra de filtros não encosta ao topo */
  embutido?: boolean;
}) {
  const [busca, setBusca] = useState("");
  const [ano, setAno] = useState("");
  const [nivel, setNivel] = useState("");
  const [curso, setCurso] = useState("");
  const [regimeFiltro, setRegimeFiltro] = useState("");
  const [items, setItems] = useState<EstudanteSituacao[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [porConfirmar, setPorConfirmar] = useState<string[]>([]);
  useEffect(() => {
    fetch("/api/propinas?pendentes=1", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setPorConfirmar(j?.numeros ?? []));
  }, []);
  const refresh = () => {
    listarSituacaoCompleta()
      .then((rows) => {
        setItems(rows);
        setMissing(false);
      })
      .catch((err) => {
        setItems([]);
        if (isMissingTable(err)) setMissing(true);
        else onAction(cmsError(err));
      });
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ficha = (numero: string) => `/gestao/estudante/${encodeURIComponent(numero)}`;

  const termo = (pesquisa ?? busca).trim().toLowerCase();
  // Como nas pautas: apelido à frente e ordem alfabética por ele
  const visiveis = (items ?? [])
    .filter((r) => !so || so.has(r.numero.toUpperCase()))
    .filter((r) => !estado || (estado === "naodefendeu" ? estadoReal(r).defesa !== "defendeu" : estado === "falta" || estado === "defendeu" ? estadoReal(r).defesa === estado : r.matricula === estado))
    // Os estudantes das turmas são todos de Licenciatura: as turmas não guardam o nível
    .filter((r) => !nivel || nivel === "Licenciatura")
    .filter((r) => (!curso || r.curso === curso) && (!regimeFiltro || r.regime === regimeFiltro) && (!ano || String(r.ano) === ano))
    .filter((r) => !termo || `${r.numero} ${r.nome}`.toLowerCase().includes(termo))
    .map((r) => ({ ...r, apelido: separarNome(r.nome).apelido }))
    .sort((a, b) => a.apelido.localeCompare(b.apelido, "pt", { sensitivity: "base" }));

  return (
    <div className="w-full space-y-6">
      {missing && <SchemaInstall />}

      <div className={`${embutido ? "" : "lg:sticky lg:top-16 z-20 -mx-4 sm:-mx-5 -mt-4 sm:-mt-5 bg-navy-50 border-b border-navy-100 !px-4 sm:!px-5 !py-5"} grid gap-3 ${pesquisa === undefined ? "sm:grid-cols-2 lg:grid-cols-5" : "sm:grid-cols-4"}`}>
        {[
          { rotulo: "Nível", valor: nivel, mudar: setNivel, todos: "Todos os níveis", opcoes: NIVEIS.map((n) => ({ valor: n as string, label: n as string })) },
          { rotulo: "Curso", valor: curso, mudar: setCurso, todos: "Todos os cursos", opcoes: CURSOS_DOCENCIA.map((c) => ({ valor: c.slug as string, label: c.titulo })) },
          { rotulo: "Regime", valor: regimeFiltro, mudar: setRegimeFiltro, todos: "Todos os regimes", opcoes: REGIMES },
          { rotulo: "Ano", valor: ano, mudar: setAno, todos: "Todos os anos", opcoes: [1, 2, 3, 4].map((a) => ({ valor: String(a), label: `${a}º ano` })) },
        ].map((f) => (
          <div key={f.rotulo} className="min-w-0">
            <Select aria-label={f.rotulo} className="esj-field" value={f.valor} onChange={(e) => f.mudar(e.target.value)}>
              <option value="">{f.todos}</option>
              {f.opcoes.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>
        ))}
        {pesquisa === undefined && (
          <input aria-label="Pesquisa" className="esj-field campo-busca" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome ou número" />
        )}
      </div>

      {!items || visiveis.length === 0 ? (
        <div className="gestao-list-card px-5 py-8 text-center text-navy-900/50 text-xs">
          {!items ? "" : "Nenhum estudante encontrado"}
        </div>
      ) : (
        <div className="gestao-list-card !overflow-x-auto [container-type:inline-size]">
          <table className={`pauta-tabela w-full min-w-[960px] text-[11px] [&_tr>*:nth-child(-n+2)]:border-r [&_tr>*]:border-[#d7e1ec] [&_tr>*]:!px-1.5 [&_tr>*:not(:nth-child(3))]:w-px`}>
            <thead>
              <tr className="gestao-list-header text-left">
                {["#", "Nº", "Nome completo", "Curso", "Regime", "Ano", ...(comEstado ? ["Estado"] : []), "Situação", "Cadeiras", "Acções"].map((c) => (
                  <th key={c} className={`px-1 py-2 whitespace-nowrap${c === "#" ? " col-n" : ""}${c === "Acções" ? " !text-center" : ""}`}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visiveis.map((row, indice) => {
                const cursoLabel = CURSOS_DOCENCIA.find((c) => c.slug === row.curso)?.titulo || row.curso;
                const regimeLabel = REGIMES.find((r) => r.valor === row.regime)?.label || row.regime;
                const real = estadoReal(row);
                return (
                  <tr key={row.numero} onClick={() => abrirFicha(row.numero)} className={`gestao-list-row [&.gestao-list-row]:text-[11px] cursor-pointer [&.gestao-list-row:hover]:bg-[#edf6fb] ${
                        indice % 2 ? "[&.gestao-list-row]:bg-[#f6f9fc]" : "[&.gestao-list-row]:bg-white"
                      }`}>
                      <td className="px-1 py-2 text-center font-mono text-navy-900/40">{indice + 1}</td>
                      <td className="px-1 py-2 font-mono font-bold text-sky whitespace-nowrap">{row.numero}</td>
                      <td className="px-1 py-2 text-navy-900 whitespace-nowrap">{apelidoNome(row.nome)}</td>
                      <td title={cursoLabel} className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{cursoLabel ? codigoCurso(cursoLabel) : "—"}</td>
                      <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{regimeLabel || "—"}</td>
                      <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{row.ano ? `${row.ano}º` : "—"}</td>
                      {comEstado && <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{real.ponto}</td>}
                      <td className={`px-1 py-2 whitespace-nowrap font-semibold ${real.regular ? "text-leaf" : "text-crimson"}`}>
                        {real.regular ? "Regularizado" : "Não regularizado"}
                        {porConfirmar.includes(row.numero.toUpperCase()) && <span className="ml-1 inline-flex align-middle text-sky" title="Comprovativo por confirmar" aria-label="Comprovativo por confirmar"><ClipboardList size={12} /></span>}
                      </td>
                      <td className="px-1 py-2 whitespace-nowrap font-semibold">
                        {row.emFalta.length || row.concluidas.length ? (
                          <>
                            {row.emFalta.length > 0 && <span className="mr-2 text-crimson">{row.emFalta.length} em falta</span>}
                            {row.concluidas.length > 0 && (
                              <span className="text-leaf">
                                {row.concluidas.length}/{row.plano.length} aprovadas
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-navy-900/40">—</span>
                        )}
                      </td>
                      <td className="px-1 py-0 !text-center whitespace-nowrap">
                        <span className="inline-flex items-center gap-2 align-middle">
                        <Link href={ficha(row.numero)} onClick={(e) => { e.preventDefault(); e.stopPropagation(); abrirFicha(row.numero); }} className="text-[11px] font-bold text-sky hover:underline">VER</Link>
                        </span>
                      </td>
                    </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
