"use client";

import { Fragment, FormEvent, useEffect, useState } from "react";
import { Search, Trash2 } from "lucide-react";
import { CURSOS_DOCENCIA } from "@/lib/docencia";
import { listarSituacaoCompleta, type EstudanteSituacao } from "@/lib/situacao";
import {
  cmsError,
  deleteSituacaoEstudante,
  isMissingTable,
  saveSituacaoEstudante,
  type MatriculaEstado,
} from "@/lib/cms";
import { gestorSessao } from "@/lib/gestao-auth";
import SchemaInstall from "@/components/gestao/SchemaInstall";

const REGIMES = [
  { valor: "diurno", label: "Diurno" },
  { valor: "pos-laboral", label: "Pós-laboral" },
];

const ESTADOS_MATRICULA: { valor: MatriculaEstado; label: string }[] = [
  { valor: "activo", label: "Activo" },
  { valor: "trancado", label: "Trancado" },
  { valor: "desistiu", label: "Desistiu" },
];

/** Cor do estado de matrícula — activo fica neutro (é o normal), trancado/desistiu chamam a atenção. */
function corMatricula(estado: MatriculaEstado) {
  if (estado === "trancado") return "text-amber-600";
  if (estado === "desistiu") return "text-crimson";
  return "text-leaf";
}

/** Uma só lista com tudo sobre cada estudante; ao clicar numa linha, a secretaria actualiza a situação dele. */
export default function SituacaoEstudantes({ onAction }: { onAction: (m: string) => void }) {
  const [pesquisa, setPesquisa] = useState("");
  const [items, setItems] = useState<EstudanteSituacao[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [autor, setAutor] = useState<string | null>(null);

  const [aberto, setAberto] = useState<string | null>(null);
  const [regularizado, setRegularizado] = useState(true);
  const [observacao, setObservacao] = useState("");
  const [matriculaEstado, setMatriculaEstado] = useState<MatriculaEstado>("activo");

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
    gestorSessao().then((s) => setAutor(s?.autor || s?.email || null));
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const abrir = (row: EstudanteSituacao) => {
    if (aberto === row.numero) return setAberto(null);
    setAberto(row.numero);
    setRegularizado(row.regularizado);
    setObservacao(row.observacao);
    setMatriculaEstado(row.matricula);
  };

  const gravar = async (e: FormEvent, row: EstudanteSituacao) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveSituacaoEstudante({
        numeroEstudante: row.numero,
        nome: row.nome,
        curso: row.curso || undefined,
        regime: row.regime || undefined,
        regularizado,
        observacao,
        matriculaEstado,
        updatedBy: autor || undefined,
      });
      setAberto(null);
      refresh();
      onAction("Situação do estudante gravada.");
    } catch (error) {
      if (isMissingTable(error)) setMissing(true);
      onAction(cmsError(error));
    } finally {
      setBusy(false);
    }
  };

  const remover = async (id: string) => {
    try {
      await deleteSituacaoEstudante(id);
      refresh();
      onAction("Registo removido.");
    } catch (error) {
      onAction(cmsError(error));
    }
  };

  const termo = pesquisa.trim().toLowerCase();
  const visiveis = (items ?? []).filter((r) => !termo || `${r.numero} ${r.nome}`.toLowerCase().includes(termo));

  return (
    <div className="w-full space-y-6">
      {missing && <SchemaInstall />}

      <div className="bg-white border border-navy-100 p-4 flex items-center gap-2">
        <Search size={16} className="text-navy-900/40" />
        <input
          value={pesquisa}
          onChange={(e) => setPesquisa(e.target.value)}
          placeholder="Pesquisar por número de estudante ou nome…"
          className="flex-1 min-w-0 border-none outline-none text-sm text-navy-900 placeholder:text-navy-900/40"
        />
      </div>

      {!items || visiveis.length === 0 ? (
        <div className="gestao-list-card px-5 py-8 text-center text-navy-900/50 text-xs">
          {!items ? "A carregar…" : "Nenhum estudante encontrado"}
        </div>
      ) : (
        <div className="gestao-list-card overflow-x-auto">
          <table className="w-full min-w-[880px] text-[13px]">
            <thead>
              <tr className="gestao-list-header text-left">
                {["Estudante", "Curso / Regime", "Situação", "Cadeiras em falta", "Observação", ""].map((c) => (
                  <th key={c} className="px-2 py-2 text-[14px] whitespace-nowrap">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visiveis.map((row) => {
                const cursoLabel = CURSOS_DOCENCIA.find((c) => c.slug === row.curso)?.titulo || row.curso;
                const regimeLabel = REGIMES.find((r) => r.valor === row.regime)?.label || row.regime;
                const registoId = row.registoId;
                return (
                  <Fragment key={row.numero}>
                    <tr onClick={() => abrir(row)} className="gestao-list-row cursor-pointer">
                      <td className="px-2 py-2 text-navy-900 whitespace-nowrap">
                        {row.nome}
                        <span className="block font-mono font-semibold text-sky">{row.numero}</span>
                      </td>
                      <td className="px-2 py-2 text-navy-900/70 whitespace-nowrap">
                        {cursoLabel || "—"}
                        <span className="block">{[regimeLabel, row.ano ? `${row.ano}º ano` : ""].filter(Boolean).join(" · ")}</span>
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap font-semibold">
                        <span className={`block ${row.regularizado ? "text-leaf" : "text-crimson"}`}>
                          {row.regularizado ? "Regularizado" : "Não regularizado"}
                        </span>
                        <span className={`block ${corMatricula(row.matricula)}`}>
                          Matrícula: {ESTADOS_MATRICULA.find((e) => e.valor === row.matricula)?.label.toLowerCase()}
                        </span>
                      </td>
                      <td className="px-2 py-2 text-crimson">
                        <div className="w-[200px]">
                        {row.emFalta.length
                          ? [1, 2].map((sem) => {
                              const doSemestre = row.emFalta.filter((c) => c.semestre === sem);
                              return doSemestre.length ? (
                                <span key={sem} className="block">
                                  <b>{sem}º sem:</b> {doSemestre.map((c) => c.nome).join(", ")}
                                </span>
                              ) : null;
                            })
                          : <span className="text-navy-900/40">—</span>}
                        </div>
                      </td>
                      <td className="px-2 py-2 text-navy-900/60">{row.observacao || "—"}</td>
                      <td className="px-2 py-2 text-right">
                        {registoId && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void remover(registoId);
                            }}
                            title="Remover"
                            className="gestao-list-action text-crimson hover:border-crimson/30 hover:text-crimson"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </td>
                    </tr>
                    {aberto === row.numero && (
                      <tr>
                        <td colSpan={6} className="px-2 py-3">
                          <form onSubmit={(e) => void gravar(e, row)} className="flex flex-wrap items-center gap-3">
                            <label className="flex items-center gap-2 h-9 font-semibold text-navy-900 whitespace-nowrap">
                              <input type="checkbox" checked={regularizado} onChange={(e) => setRegularizado(e.target.checked)} className="accent-leaf" />
                              Regularizado
                            </label>
                            <select
                              aria-label="Matrícula"
                              value={matriculaEstado}
                              onChange={(e) => setMatriculaEstado(e.target.value as MatriculaEstado)}
                              className="esj-field !w-40"
                            >
                              {ESTADOS_MATRICULA.map((e) => (
                                <option key={e.valor} value={e.valor}>
                                  {e.label}
                                </option>
                              ))}
                            </select>
                            <input
                              aria-label="Observação"
                              value={observacao}
                              onChange={(e) => setObservacao(e.target.value)}
                              placeholder="Observação (ex.: n.º do recibo, data)"
                              className="esj-field !w-80"
                            />
                            <button type="submit" disabled={busy} className="bg-leaf hover:bg-crimson disabled:opacity-60 text-white font-semibold text-xs h-9 px-4 whitespace-nowrap">
                              {busy ? "A GRAVAR…" : "GRAVAR"}
                            </button>
                          </form>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
