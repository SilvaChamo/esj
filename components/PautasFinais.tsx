"use client";

import BaixarPdf from "@/components/BaixarPdf";
import PautaCabecalho from "@/components/PautaCabecalho";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ClipboardList } from "lucide-react";
import { CURSOS_DOCENCIA, type CursoDocenciaSlug } from "@/lib/docencia";
import { getCurriculoPorCurso, type RegimeCurso } from "@/lib/curriculo";
import { comCodigosActuais, listarCadeirasOverrides, type CadeiraOverride } from "@/lib/docencia-cadeiras";
import type { NotaEstudante } from "@/lib/notas";
import { separarNome } from "@/lib/admissao";

const REGIMES: { valor: RegimeCurso; label: string }[] = [
  { valor: "diurno", label: "Diurno" },
  { valor: "pos-laboral", label: "Pós-laboral" },
];

const ANOS = [1, 2, 3, 4] as const;

/**
 * Semestre lectivo detectado a partir do mês corrente — só define o ponto de
 * partida do filtro (Março–Agosto = 1º Semestre, Setembro–Fevereiro = 2º),
 * o utilizador continua livre para trocar e ver o outro semestre.
 */
function semestreActual(): 1 | 2 {
  const mes = new Date().getMonth() + 1;
  return mes >= 3 && mes <= 8 ? 1 : 2;
}

export default function PautasFinais({
  curso,
  regimeInicial = "diurno",
}: {
  curso: CursoDocenciaSlug;
  regimeInicial?: RegimeCurso;
}) {
  const router = useRouter();
  const [regime, setRegime] = useState<RegimeCurso>(regimeInicial);
  const [ano, setAno] = useState<1 | 2 | 3 | 4>(1);
  const [semestre, setSemestre] = useState<1 | 2>(() => semestreActual());
  const [cadeiraCodigo, setCadeiraCodigo] = useState<string | null>(null);
  const [pauta, setPauta] = useState<NotaEstudante[] | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [semSessao, setSemSessao] = useState(false);

  // Ano + Semestre juntos — nunca mistura cadeiras de anos diferentes.
  // Os números das cadeiras podem ter mudado desde o plano fixo.
  const [codigos, setCodigos] = useState<CadeiraOverride[]>([]);
  useEffect(() => {
    void listarCadeirasOverrides().then(({ overrides }) => setCodigos(overrides));
  }, []);

  const cadeirasFiltradas = useMemo(
    () =>
      comCodigosActuais(getCurriculoPorCurso(curso, regime), codigos, curso).filter(
        (c) => c.ano === ano && c.semestre === semestre
      ),
    [curso, regime, ano, semestre, codigos]
  );
  const cadeiraSel = cadeirasFiltradas.find((c) => c.codigo === cadeiraCodigo) || null;

  useEffect(() => {
    setCadeiraCodigo(null);
  }, [curso, regime, ano, semestre]);

  useEffect(() => {
    let cancelado = false;
    setPauta(null);
    setErro("");
    setSemSessao(false);
    setCarregando(true);
    fetch("/api/pauta-final", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ curso, regime }),
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (cancelado) return;
        if (res.ok) return setPauta(json.linhas);
        setSemSessao(res.status === 401);
        setErro(json.error || "Não foi possível abrir a pauta");
      })
      .catch(() => !cancelado && setErro("Não foi possível abrir a pauta"))
      .finally(() => !cancelado && setCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [curso, regime]);

  // Pauta geral (sem cadeira seleccionada): só o ano/semestre escolhidos.
  const pautaVisivel = useMemo(() => {
    if (!pauta) return pauta;
    if (cadeiraSel) return pauta.filter((e) => e.cadeiraCodigo === cadeiraSel.codigo);
    return pauta.filter((e) => e.ano === ano && e.semestre === semestre);
  }, [pauta, cadeiraSel, ano, semestre]);

  return (
    <section className="mx-auto max-w-7xl px-4 py-6 md:py-8">
      <div className="grid lg:grid-cols-[280px_minmax(0,1fr)] gap-5 items-start">
        <div className="lg:sticky lg:top-24 space-y-5">
          <div className="bg-white border border-navy-100 p-5">
            <span className="block text-xs font-bold text-navy-900 mb-2 uppercase tracking-wide">
              Regime
            </span>
            <div className="flex gap-2">
              {REGIMES.map((r) => (
                <button
                  key={r.valor}
                  type="button"
                  onClick={() => setRegime(r.valor)}
                  className={`flex-1 px-3 py-2 rounded text-sm font-semibold transition-colors border ${
                    regime === r.valor
                      ? "bg-leaf text-white border-leaf"
                      : "text-navy-900/70 border-navy-100 hover:border-sky"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-navy-100 p-5 space-y-4">
            <div>
              <label
                htmlFor="pautas-ano"
                className="block text-xs font-bold text-navy-900 mb-1.5 uppercase tracking-wide"
              >
                Ano
              </label>
              <select
                id="pautas-ano"
                value={ano}
                onChange={(e) => setAno(Number(e.target.value) as 1 | 2 | 3 | 4)}
                className="w-full border border-navy-100 rounded px-3 py-2.5 text-sm text-navy-900 bg-white focus:outline-none focus:border-sky"
              >
                {ANOS.map((a) => (
                  <option key={a} value={a}>
                    {a}º Ano
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="pautas-curso"
                className="block text-xs font-bold text-navy-900 mb-1.5 uppercase tracking-wide"
              >
                Curso
              </label>
              <div className="relative">
                <select
                  id="pautas-curso"
                  value={curso}
                  onChange={(e) => router.push(`/pautas/${e.target.value}?regime=${regime}`)}
                  className="w-full appearance-none border border-navy-100 rounded pl-3 pr-10 py-2.5 text-sm text-navy-900 bg-white focus:outline-none focus:border-sky"
                >
                  {CURSOS_DOCENCIA.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.titulo}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-navy-900/60" />
              </div>
            </div>

            <div>
              <label
                htmlFor="pautas-semestre"
                className="block text-xs font-bold text-navy-900 mb-1.5 uppercase tracking-wide"
              >
                Semestre
              </label>
              <select
                id="pautas-semestre"
                value={semestre}
                onChange={(e) => setSemestre(Number(e.target.value) as 1 | 2)}
                className="w-full border border-navy-100 rounded px-3 py-2.5 text-sm text-navy-900 bg-white focus:outline-none focus:border-sky"
              >
                <option value={1}>1º Semestre</option>
                <option value={2}>2º Semestre</option>
              </select>
            </div>
          </div>
        </div>

        <div className="min-w-0 space-y-5">
          <div className="bg-white border border-navy-100 overflow-hidden">
            <div className="px-5 py-4 bg-cream/70 border-b border-navy-100 flex flex-wrap items-center justify-between gap-3">
              <PautaCabecalho
                titulo="Pauta final"
                curso={CURSOS_DOCENCIA.find((c) => c.slug === curso)?.titulo ?? curso}
                cadeira={cadeiraSel ? `${cadeiraSel.nome} (${cadeiraSel.codigo})` : "Todas as cadeiras já publicadas"}
                ano={ano}
                semestre={semestre}
                regime={regime}
                docente={cadeiraSel?.docente}
              />
              {pauta && (
                <div className="flex w-full items-center gap-3 sm:w-auto">
                <div className="relative min-w-0 flex-1 sm:flex-none">
                  <select
                    aria-label="Cadeira"
                    value={cadeiraCodigo ?? ""}
                    onChange={(e) => setCadeiraCodigo(e.target.value || null)}
                    className="w-full appearance-none border border-navy-100 rounded pl-3 pr-10 py-2.5 text-sm text-navy-900 bg-white focus:outline-none focus:border-sky"
                  >
                    <option value="">Todas as cadeiras</option>
                    {cadeirasFiltradas.map((c) => (
                      <option key={c.id} value={c.codigo}>
                        {c.nome}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={16} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-navy-900/60" />
                </div>
                {pautaVisivel && pautaVisivel.length > 0 && (
                  <BaixarPdf
                    className="h-[42px]"
                    titulo={`Pauta final · ${CURSOS_DOCENCIA.find((c) => c.slug === curso)?.titulo ?? curso} · ${regime === "diurno" ? "Diurno" : "Pós-laboral"} · ${ano}º Ano · ${semestre}º Semestre${cadeiraSel ? ` · ${cadeiraSel.nome}` : ""}`}
                    colunas={["Nº", "Nº Estudante", "Apelido", "Nome", "Cadeira", "Frequência", "Exame normal", "Recorrência", "Média", "Situação"]}
                    linhas={pautaVisivel.map((e, i) => {
                      const { apelido, nome } = separarNome(e.nomeEstudante);
                      return [i + 1, e.numeroEstudante, apelido, nome, e.cadeiraCodigo, e.notaFrequencia?.toFixed(1) ?? "-", e.exameNormal?.toFixed(1) ?? "-", e.exameRecorrencia?.toFixed(1) ?? "-", e.mediaFinal?.toFixed(1) ?? "-", e.resultado ?? "-"];
                    })}
                  />
                )}
                </div>
              )}
            </div>

            {carregando ? (
              <div className="p-8 text-center text-sm text-navy-900/60">A carregar pauta…</div>
            ) : !pauta ? (
              <div className="p-8 text-center">
                <p className="text-sm font-bold text-navy-900" role="alert">
                  {erro}
                </p>
                {semSessao && (
                  <Link
                    href={`/entrar?next=${encodeURIComponent(`/pautas/${curso}?regime=${regime}`)}`}
                    className="esj-btn-hover mt-4 inline-flex h-11 items-center bg-sky text-white font-bold text-[15px] px-6 transition-colors"
                  >
                    Entrar no portal
                  </Link>
                )}
              </div>
            ) : !pautaVisivel || pautaVisivel.length === 0 ? (
              <div className="p-8 text-center">
                <ClipboardList size={28} className="mx-auto text-navy-900/30 mb-2" />
                <p className="text-sm font-bold text-navy-900">Pauta ainda não publicada</p>
                <p className="text-xs text-navy-900/60 mt-1">
                  {cadeiraSel
                    ? "O registo académico ainda não publicou o resultado final desta cadeira."
                    : "O registo académico ainda não publicou nenhum resultado final para este ano/semestre."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="pauta-tabela w-full min-w-[720px] text-left text-xs text-navy-900 border-collapse">
                  <thead>
                    <tr className="bg-cream/70 border-b border-navy-100 text-[11px] font-bold uppercase tracking-wider text-navy-900/70">
                      <th className="px-2 py-2.5 whitespace-nowrap w-10 text-center border-r border-navy-100/60">Nº</th>
                      <th className="px-2 py-2.5 whitespace-nowrap border-r border-navy-100/60">Nº Estudante</th>
                      <th className="px-2 py-2.5 whitespace-nowrap border-r border-navy-100/60">Apelido</th>
                      <th className="px-2 py-2.5 whitespace-nowrap border-r border-navy-100/60">Nome</th>
                      {!cadeiraSel && <th className="px-2 py-2.5 whitespace-nowrap border-r border-navy-100/60">Cadeira</th>}
                      <th className="px-3 py-2.5 text-center">Frequência</th>
                      <th className="px-3 py-2.5 text-center">Exame normal</th>
                      <th className="px-3 py-2.5 text-center">Recorrência</th>
                      <th className="px-3 py-2.5 text-center">Média</th>
                      <th className="px-3 py-2.5 text-center">Situação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy-100">
                    {pautaVisivel.map((e, idx) => {
                      const { apelido, nome } = separarNome(e.nomeEstudante);
                      return (
                        <tr key={e.id} className={idx % 2 === 1 ? "bg-slate-100/70" : "bg-white"}>
                          <td className="px-2 py-2 text-center text-navy-900/50 font-mono border-r border-navy-100/60">{idx + 1}</td>
                          <td className="px-2 py-2 font-mono font-bold text-sky border-r border-navy-100/60">{e.numeroEstudante}</td>
                          <td className="px-2 py-2 text-[11px] font-semibold text-navy-900 uppercase border-r border-navy-100/60">{apelido}</td>
                          <td className="px-2 py-2 text-navy-900 border-r border-navy-100/60">{nome}</td>
                          {!cadeiraSel && (
                            <td className="px-2 py-2 text-navy-900/70 border-r border-navy-100/60">{e.cadeiraCodigo}</td>
                          )}
                          <td className="px-3 py-2 text-center tabular-nums font-semibold">{e.notaFrequencia?.toFixed(1) ?? "-"}</td>
                          <td className="px-3 py-2 text-center tabular-nums">{e.exameNormal?.toFixed(1) ?? "-"}</td>
                          <td className="px-3 py-2 text-center tabular-nums">{e.exameRecorrencia?.toFixed(1) ?? "-"}</td>
                          <td className="px-3 py-2 text-center tabular-nums font-semibold">{e.mediaFinal?.toFixed(1) ?? "-"}</td>
                          <td className="px-3 py-2 text-center">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                e.resultado === "Aprovado"
                                  ? "bg-leaf/20 text-leaf"
                                  : e.resultado === "Reprovado" || e.resultado === "Excluído"
                                  ? "bg-crimson/20 text-crimson"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {e.resultado}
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
        </div>
      </div>
    </section>
  );
}
