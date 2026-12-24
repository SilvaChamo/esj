"use client";

import PautaPapel from "@/components/PautaPapel";
import { pdfDaPauta } from "@/lib/pauta-pdf";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ClipboardList } from "lucide-react";
import { CURSOS_DOCENCIA, type CursoDocenciaSlug } from "@/lib/docencia";
import { getCurriculoPorCurso, type RegimeCurso } from "@/lib/curriculo";
import { comCodigosActuais, listarCadeirasOverrides, type CadeiraOverride } from "@/lib/docencia-cadeiras";
import type { NotaEstudante } from "@/lib/notas";
import { ANO_LECTIVO } from "@/lib/admissao";
import Select from "@/components/Select";

const REGIMES: { valor: RegimeCurso; label: string }[] = [
  { valor: "diurno", label: "Laboral" },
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
  const [turmaSel, setTurmaSel] = useState<string | null>(null);
  const [pauta, setPauta] = useState<NotaEstudante[] | null>(null);
  const [imagens, setImagens] = useState<string[]>([]);
  const [assinaturas, setAssinaturas] = useState<Record<string, number>>({});
  const [assinaturasDocente, setAssinaturasDocente] = useState<Record<string, number>>({});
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
  const cadeiraSel = cadeirasFiltradas.find((c) => c.codigo === cadeiraCodigo) ?? cadeirasFiltradas[0] ?? null;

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
        if (res.ok) {
          setImagens(json.imagens ?? []);
          setAssinaturas(json.assinaturas ?? {});
          setAssinaturasDocente(json.assinaturasDocente ?? {});
          return setPauta(json.linhas);
        }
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
  const pautaCadeira = useMemo(() => {
    if (!pauta) return pauta;
    return cadeiraSel ? pauta.filter((e) => e.cadeiraCodigo === cadeiraSel.codigo) : [];
  }, [pauta, cadeiraSel]);
  // O selector da turma só aparece quando o curso tem duas ou mais turmas
  const turmas = useMemo(() => Array.from(new Set((pauta ?? []).map((e) => e.turma).filter((t): t is string => Boolean(t)))).sort(), [pauta]);
  const turmaActual = turmaSel && turmas.includes(turmaSel) ? turmaSel : turmas[0];
  const pautaVisivel = turmas.length >= 2 ? pautaCadeira?.filter((e) => e.turma === turmaActual) : pautaCadeira;

  const tituloCurso = CURSOS_DOCENCIA.find((c) => c.slug === curso)?.titulo ?? curso;

  // O mesmo PDF que a Direcção assina, para o estudante descarregar
  const baixarPdf = async () => {
    if (!cadeiraSel || !pautaVisivel?.length) return;
    const logo = await fetch("/esj-logo-mark.png").then((r) => r.arrayBuffer());
    const blob = await pdfDaPauta(
      { titulo: "Pauta final", curso: tituloCurso, cadeira: cadeiraSel.nome, ano, semestre, regime, anoLectivo: ANO_LECTIVO },
      pautaVisivel,
      logo,
      null,
      true
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Pauta final - ${cadeiraSel.nome}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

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
              <Select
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
              </Select>
            </div>

            <div>
              <label
                htmlFor="pautas-curso"
                className="block text-xs font-bold text-navy-900 mb-1.5 uppercase tracking-wide"
              >
                Curso
              </label>
              <div className="relative">
                <Select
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
                </Select>
              </div>
            </div>

            {turmas.length >= 2 && (
              <div>
                <label
                  htmlFor="pautas-turma"
                  className="block text-xs font-bold text-navy-900 mb-1.5 uppercase tracking-wide"
                >
                  Turma
                </label>
                <div className="relative">
                  <Select
                    id="pautas-turma"
                    value={turmaActual}
                    onChange={(e) => setTurmaSel(e.target.value)}
                    className="w-full appearance-none border border-navy-100 rounded pl-3 pr-10 py-2.5 text-sm text-navy-900 bg-white focus:outline-none focus:border-sky"
                  >
                    {turmas.map((t) => (
                      <option key={t} value={t}>
                        Turma {t}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="pautas-semestre"
                className="block text-xs font-bold text-navy-900 mb-1.5 uppercase tracking-wide"
              >
                Semestre
              </label>
              <Select
                id="pautas-semestre"
                value={semestre}
                onChange={(e) => setSemestre(Number(e.target.value) as 1 | 2)}
                className="w-full border border-navy-100 rounded px-3 py-2.5 text-sm text-navy-900 bg-white focus:outline-none focus:border-sky"
              >
                <option value={1}>1º Semestre</option>
                <option value={2}>2º Semestre</option>
              </Select>
            </div>
          </div>
        </div>

        <div className="min-w-0 space-y-5">
          <div className="bg-white border border-navy-100 overflow-hidden">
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
            ) : !cadeiraSel ? (
              <div className="p-8 text-center">
                <ClipboardList size={28} className="mx-auto text-navy-900/30 mb-2" />
                <p className="text-sm font-bold text-navy-900">Não há cadeiras neste ano e semestre</p>
              </div>
            ) : (
              <>
                <PautaPapel
                  curso={tituloCurso}
                  cadeiras={cadeirasFiltradas}
                  cadeiraCodigo={cadeiraSel.codigo}
                  onCadeira={setCadeiraCodigo}
                  ano={ano}
                  semestre={semestre}
                  regime={regime}
                  linhas={pautaVisivel ?? []}
                  fecharDevedores
                  onBaixar={pautaVisivel && pautaVisivel.length > 0 ? () => void baixarPdf() : undefined}
                  carimbo={imagens[assinaturas[cadeiraSel.codigo]] ?? null}
                  assinaturaDocente={imagens[assinaturasDocente[cadeiraSel.codigo]] ?? null}
                />
                {(!pautaVisivel || pautaVisivel.length === 0) && (
                  <div className="px-5 pb-8 text-center">
                    <p className="text-sm font-bold text-navy-900">Pauta ainda não publicada</p>
                    <p className="text-xs text-navy-900/60 mt-1">O registo académico ainda não publicou o resultado final desta cadeira</p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
