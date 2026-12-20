"use client";

import { Fragment, FormEvent, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { CURSOS_DOCENCIA } from "@/lib/docencia";
import { NIVEIS, separarNome } from "@/lib/admissao";
import { listarSituacaoCompleta, type Defesa, type EstudanteSituacao } from "@/lib/situacao";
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

export type FiltroEstado = "desistiu" | "trancado" | "falta" | "defendeu";

const pontoDeSituacao = (r: EstudanteSituacao) =>
  r.matricula === "trancado"
    ? "Trancou"
    : r.matricula === "desistiu"
      ? "Desistiu"
      : r.defesa === "falta"
        ? "Falta defender"
        : r.defesa === "defendeu"
          ? "Defendeu"
          : "Activo";

/** Uma só lista com tudo sobre cada estudante; ao clicar numa linha, a secretaria actualiza a situação dele. */
export default function SituacaoEstudantes({
  onAction,
  pesquisa,
  estado,
  comEstado,
}: {
  onAction: (m: string) => void;
  /** Sem ela, a lista traz o seu próprio campo de pesquisa. */
  pesquisa?: string;
  estado?: FiltroEstado;
  /** Mostra a coluna do ponto de situação (menu Estudante). */
  comEstado?: boolean;
}) {
  const [busca, setBusca] = useState("");
  const [defesa, setDefesa] = useState<Defesa>("");
  const [nivel, setNivel] = useState("");
  const [curso, setCurso] = useState("");
  const [regimeFiltro, setRegimeFiltro] = useState("");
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
    setDefesa(row.defesa ?? "");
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
        defesa: row.defesa === undefined ? undefined : defesa,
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

  const termo = (pesquisa ?? busca).trim().toLowerCase();
  // Como nas pautas: apelido à frente e ordem alfabética por ele
  const visiveis = (items ?? [])
    .filter((r) => !estado || (estado === "falta" || estado === "defendeu" ? r.defesa === estado : r.matricula === estado))
    // Os estudantes das turmas são todos de Licenciatura: as turmas não guardam o nível
    .filter((r) => !nivel || nivel === "Licenciatura")
    .filter((r) => (!curso || r.curso === curso) && (!regimeFiltro || r.regime === regimeFiltro))
    .filter((r) => !termo || `${r.numero} ${r.nome}`.toLowerCase().includes(termo))
    .map((r) => ({ ...r, ...separarNome(r.nome), primeiros: separarNome(r.nome).nome, nome: r.nome }))
    .sort((a, b) => a.apelido.localeCompare(b.apelido, "pt", { sensitivity: "base" }));

  return (
    <div className="w-full space-y-6">
      {missing && <SchemaInstall />}

      <div className={`bg-white border border-navy-100 p-4 grid gap-3 ${pesquisa === undefined ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3"}`}>
        {[
          { rotulo: "Nível", valor: nivel, mudar: setNivel, todos: "Todos os níveis", opcoes: NIVEIS.map((n) => ({ valor: n as string, label: n as string })) },
          { rotulo: "Curso", valor: curso, mudar: setCurso, todos: "Todos os cursos", opcoes: CURSOS_DOCENCIA.map((c) => ({ valor: c.slug as string, label: c.titulo })) },
          { rotulo: "Regime", valor: regimeFiltro, mudar: setRegimeFiltro, todos: "Todos os regimes", opcoes: REGIMES },
        ].map((f) => (
          <label key={f.rotulo} className="block">
            <span className="block text-xs font-bold text-navy-900 mb-1">{f.rotulo}</span>
            <select className="esj-field" value={f.valor} onChange={(e) => f.mudar(e.target.value)}>
              <option value="">{f.todos}</option>
              {f.opcoes.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        ))}
        {pesquisa === undefined && (
          <label className="block">
            <span className="block text-xs font-bold text-navy-900 mb-1">Pesquisa</span>
            <input className="esj-field" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome ou número" />
          </label>
        )}
      </div>

      {!items || visiveis.length === 0 ? (
        <div className="gestao-list-card px-5 py-8 text-center text-navy-900/50 text-xs">
          {!items ? "A carregar…" : "Nenhum estudante encontrado"}
        </div>
      ) : (
        <div className="gestao-list-card overflow-x-auto [container-type:inline-size]">
          <table className="pauta-tabela w-full min-w-[880px] text-[13px]">
            <thead>
              <tr className="gestao-list-header text-left">
                {["#", "Nº", "Apelido", "Nome", "Curso", "Regime", "Ano", ...(comEstado ? ["Ponto de situação"] : []), "Situação", "Cadeiras", ""].map((c) => (
                  <th key={c} className="px-2 py-2 text-[14px] whitespace-nowrap">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visiveis.map((row, indice) => {
                const cursoLabel = CURSOS_DOCENCIA.find((c) => c.slug === row.curso)?.titulo || row.curso;
                const regimeLabel = REGIMES.find((r) => r.valor === row.regime)?.label || row.regime;
                const registoId = row.registoId;
                return (
                  <Fragment key={row.numero}>
                    <tr onClick={() => abrir(row)} className={`gestao-list-row cursor-pointer [&.gestao-list-row:hover]:bg-[#edf6fb] ${
                        indice % 2 ? "[&.gestao-list-row]:bg-[#f6f9fc]" : "[&.gestao-list-row]:bg-white"
                      }`}>
                      <td className="px-2 py-2 text-center font-mono text-navy-900/40">{indice + 1}</td>
                      <td className="px-2 py-2 font-mono font-bold text-sky whitespace-nowrap">{row.numero}</td>
                      <td className="px-2 py-2 font-bold uppercase tracking-wide text-navy-900 whitespace-nowrap">{row.apelido}</td>
                      <td className="px-2 py-2 text-navy-900/80 whitespace-nowrap">{row.primeiros}</td>
                      <td className="px-2 py-2 text-navy-900/70 whitespace-nowrap">{cursoLabel || "—"}</td>
                      <td className="px-2 py-2 text-navy-900/70 whitespace-nowrap">{regimeLabel || "—"}</td>
                      <td className="px-2 py-2 text-navy-900/70 whitespace-nowrap">{row.ano ? `${row.ano}º` : "—"}</td>
                      {comEstado && <td className="px-2 py-2 text-navy-900/70 whitespace-nowrap">{pontoDeSituacao(row)}</td>}
                      <td className={`px-2 py-2 whitespace-nowrap font-semibold ${row.regularizado ? "text-leaf" : "text-crimson"}`}>
                        {row.regularizado ? "Regularizado" : "Não regularizado"}
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap font-semibold">
                        {row.emFalta.length || row.concluidas.length ? (
                          <div className="flex items-center justify-between gap-3">
                            <span>
                              {row.emFalta.length > 0 && <span className="mr-2 text-crimson">{row.emFalta.length} em falta</span>}
                              {row.concluidas.length > 0 && (
                                <span className="text-leaf">
                                  {row.concluidas.length} aprovada{row.concluidas.length === 1 ? "" : "s"}
                                </span>
                              )}
                            </span>
                            <span className="text-xs font-bold text-sky">{aberto === row.numero ? "Fechar" : "Ver"}</span>
                          </div>
                        ) : (
                          <span className="text-navy-900/40">—</span>
                        )}
                      </td>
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
                        <td colSpan={comEstado ? 11 : 10} className="px-2 py-3">
                          <div className="sticky left-2 w-[calc(100cqw-1rem)]">
                            {(row.emFalta.length > 0 || row.concluidas.length > 0) && (
                              <div className="mb-4 grid gap-3 md:grid-cols-2">
                                {[1, 2].map((sem) => {
                                  const doSemestre = [
                                    ...row.emFalta.map((c) => ({ ...c, feita: false })),
                                    ...row.concluidas.map((c) => ({ ...c, feita: true })),
                                  ]
                                    .filter((c) => c.semestre === sem)
                                    .sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
                                  // O cartão de um semestre só aparece quando já há notas publicadas dele
                                  return doSemestre.length ? (
                                    <div key={sem} className={`border border-navy-100 ${sem === 2 ? "md:col-start-2" : ""}`}>
                                      <p className="border-b border-navy-100 bg-cream px-3 py-2 text-xs lg:text-[13px] font-bold text-navy-900/70">
                                        {sem}º semestre
                                      </p>
                                      <ul className="divide-y divide-white text-xs">
                                        {doSemestre.map((c) => (
                                          <li
                                            key={c.codigo}
                                            className={`flex items-center justify-between gap-3 px-3 py-1.5 ${
                                              c.feita ? "odd:bg-leaf/10 even:bg-leaf/5" : "odd:bg-crimson/10 even:bg-crimson/5"
                                            }`}
                                          >
                                            <span className="text-navy-900">{c.nome}</span>
                                            <span className={`whitespace-nowrap text-xs font-bold ${c.feita ? "text-leaf" : "text-crimson"}`}>
                                              {c.feita ? "Aprovada" : "Em falta"}
                                            </span>
                                          </li>
                                        ))}
                                      </ul>
                                    </div>
                                  ) : null;
                                })}
                              </div>
                            )}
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
                            {row.defesa !== undefined && (
                              <select aria-label="Defesa" value={defesa} onChange={(e) => setDefesa(e.target.value as Defesa)} className="esj-field !w-40">
                                <option value="">Defesa</option>
                                <option value="falta">Falta defender</option>
                                <option value="defendeu">Defendeu</option>
                              </select>
                            )}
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
                          </div>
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
