"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { CURSOS_DOCENCIA } from "@/lib/docencia";
import { NIVEIS, separarNome } from "@/lib/admissao";
import { estadoReal, listarSituacaoCompleta, type EstudanteSituacao } from "@/lib/situacao";
import {
  cmsError,
  deleteSituacaoEstudante,
  isMissingTable,
} from "@/lib/cms";
import SchemaInstall from "@/components/gestao/SchemaInstall";
import Select from "@/components/Select";

const REGIMES = [
  { valor: "diurno", label: "Diurno" },
  { valor: "pos-laboral", label: "Pós-laboral" },
];

export type FiltroEstado = "desistiu" | "trancado" | "falta" | "defendeu";

const SECCOES: Record<FiltroEstado, string> = { desistiu: "est-desistidos", trancado: "est-trancados", falta: "est-falta", defendeu: "est-defenderam" };

/** Uma só lista com tudo sobre cada estudante; ao clicar numa linha abre-se a ficha dele. */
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
  const router = useRouter();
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

  // Para onde a ficha volta
  const lembrar = () => sessionStorage.setItem("esj-voltar", pesquisa !== undefined ? "situacao" : estado ? SECCOES[estado] : "est-situacao");
  const ficha = (numero: string) => `/gestao/estudante/${encodeURIComponent(numero)}`;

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
    .filter((r) => !estado || (estado === "falta" || estado === "defendeu" ? estadoReal(r).defesa === estado : r.matricula === estado))
    // Os estudantes das turmas são todos de Licenciatura: as turmas não guardam o nível
    .filter((r) => !nivel || nivel === "Licenciatura")
    .filter((r) => (!curso || r.curso === curso) && (!regimeFiltro || r.regime === regimeFiltro) && (!ano || String(r.ano) === ano))
    .filter((r) => !termo || `${r.numero} ${r.nome}`.toLowerCase().includes(termo))
    .map((r) => ({ ...r, ...separarNome(r.nome), primeiros: separarNome(r.nome).nome, nome: r.nome }))
    .sort((a, b) => a.apelido.localeCompare(b.apelido, "pt", { sensitivity: "base" }));

  return (
    <div className="w-full space-y-6">
      {missing && <SchemaInstall />}

      <div className={`-mx-4 sm:-mx-5 -mt-4 sm:-mt-5 bg-white border-b border-navy-100 !px-4 sm:!px-5 py-3 !pb-5 grid gap-3 ${pesquisa === undefined ? "sm:grid-cols-2 lg:grid-cols-5" : "sm:grid-cols-4"}`}>
        {[
          { rotulo: "Nível", valor: nivel, mudar: setNivel, todos: "Todos os níveis", opcoes: NIVEIS.map((n) => ({ valor: n as string, label: n as string })) },
          { rotulo: "Curso", valor: curso, mudar: setCurso, todos: "Todos os cursos", opcoes: CURSOS_DOCENCIA.map((c) => ({ valor: c.slug as string, label: c.titulo })) },
          { rotulo: "Regime", valor: regimeFiltro, mudar: setRegimeFiltro, todos: "Todos os regimes", opcoes: REGIMES },
          { rotulo: "Ano", valor: ano, mudar: setAno, todos: "Todos os anos", opcoes: [1, 2, 3, 4].map((a) => ({ valor: String(a), label: `${a}º ano` })) },
        ].map((f) => (
          <label key={f.rotulo} className="block">
            <span className="block text-xs font-bold text-navy-900 mb-1">{f.rotulo}</span>
            <Select className="esj-field" value={f.valor} onChange={(e) => f.mudar(e.target.value)}>
              <option value="">{f.todos}</option>
              {f.opcoes.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.label}
                </option>
              ))}
            </Select>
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
          <table className="pauta-tabela w-full min-w-[880px] text-[12px]">
            <thead>
              <tr className="gestao-list-header text-left">
                {["#", "Nº", "Apelido", "Nome", "Curso", "Regime", "Ano", ...(comEstado ? ["Estado"] : []), "Situação", "Cadeiras", ""].map((c) => (
                  <th key={c} className="px-1 py-2 text-[13px] whitespace-nowrap">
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
                const real = estadoReal(row);
                return (
                  <tr key={row.numero} onClick={() => { lembrar(); router.push(ficha(row.numero)); }} className={`gestao-list-row cursor-pointer [&.gestao-list-row:hover]:bg-[#edf6fb] ${
                        indice % 2 ? "[&.gestao-list-row]:bg-[#f6f9fc]" : "[&.gestao-list-row]:bg-white"
                      }`}>
                      <td className="px-1 py-2 text-center font-mono text-navy-900/40">{indice + 1}</td>
                      <td className="px-1 py-2 font-mono font-bold text-sky whitespace-nowrap">{row.numero}</td>
                      <td className="px-1 py-2 font-bold uppercase tracking-wide text-navy-900 whitespace-nowrap">{row.apelido}</td>
                      <td className="px-1 py-2 text-navy-900/80 whitespace-nowrap">{row.primeiros}</td>
                      <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{cursoLabel || "—"}</td>
                      <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{regimeLabel || "—"}</td>
                      <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{row.ano ? `${row.ano}º` : "—"}</td>
                      {comEstado && <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{real.ponto}</td>}
                      <td className={`px-1 py-2 whitespace-nowrap font-semibold ${real.regular ? "text-leaf" : "text-crimson"}`}>
                        {real.regular ? "Regularizado" : "Não regularizado"}
                        {porConfirmar.includes(row.numero.toUpperCase()) && <span className="ml-2 text-sky">Comprovativo por confirmar</span>}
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
                      <td className="px-1 py-0 text-right whitespace-nowrap">
                        <span className="inline-flex items-center gap-2 align-middle">
                        <Link href={ficha(row.numero)} onClick={(e) => { e.stopPropagation(); lembrar(); }} className="text-xs font-bold text-sky hover:underline">Ver</Link>
                        {registoId && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void remover(registoId);
                            }}
                            title="Remover"
                            className="gestao-list-action !h-6 !w-7 text-crimson hover:border-crimson/30 hover:text-crimson"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                        {!registoId && <span className="h-6 w-7" />}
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
