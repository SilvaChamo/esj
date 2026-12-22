"use client";

import { gravarCache, lerCache } from "@/lib/cache-local";
import PautaCabecalho from "@/components/PautaCabecalho";
import { dataPorExtenso } from "@/components/PautaPapel";
import AssinaturaDocente from "@/components/docencia/AssinaturaDocente";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { CURSOS_DOCENCIA, type CursoDocenciaSlug } from "@/lib/docencia";
import type { RegimeCurso } from "@/lib/curriculo";
import { listarPautaCadeira, type NotaEstudante, type ResultadoNota } from "@/lib/notas";
import { listarTurma, repartirTurmas, type EstudanteTurma } from "@/lib/turma";

type LinhaPauta = {
  numeroEstudante: string;
  apelido: string;
  primeiroNome: string;
  regime: RegimeCurso;
  turma: string | null;
  estudanteId: string | null;
  teste1: string;
  teste2: string;
  trabalho: string;
  exame: string;
  guardando: boolean;
  erro: string | null;
  ok: boolean;
};

/** Separa o último segmento como apelido e o resto como primeiro(s) nome(s). */
function splitNome(nomeCompleto: string): { apelido: string; primeiroNome: string } {
  const partes = nomeCompleto.trim().split(/\s+/);
  if (partes.length === 1) return { apelido: partes[0], primeiroNome: "" };
  return {
    apelido: partes[partes.length - 1],
    primeiroNome: partes.slice(0, -1).join(" "),
  };
}

export { calcularResultadoPauta, type AvaliacaoResultado } from "@/lib/resultado-pauta";
import { calcularResultadoPauta, type AvaliacaoResultado } from "@/lib/resultado-pauta";

/** Badge do resultado — partilhado entre a tabela (desktop) e os cartões (telemóvel). */
const COR_RESULTADO: Record<ResultadoNota, string> = {
  Dispensado: "text-leaf",
  Aprovado: "text-leaf",
  Admitido: "text-sky",
  "Recorrência": "text-amber-600",
  "Em Frequência": "text-slate-600",
  Reprovado: "text-crimson",
  "Excluído": "text-crimson",
};

const memoria = new Map<string, [EstudanteTurma[] | null, NotaEstudante[] | null]>();

// Notas digitadas e ainda por guardar, por pauta: ficam mesmo que o docente mude de pauta e volte
const porGuardar = new Map<string, Map<string, LinhaPauta>>();

const TITULOS = { frequencia: "Pauta de frequência", semestral: "Pauta semestral", exame_final: "Pauta de exame final" };

export default function PautaCadeira({
  curso,
  cadeiraCodigo,
  cadeiraNome,
  ano,
  semestre,
  regime,
  turmaSel,
  onTurmas,
  tipo,
  userId,
}: {
  curso: CursoDocenciaSlug;
  cadeiraCodigo: string;
  cadeiraNome: string;
  ano: number | null;
  semestre: number | null;
  regime: "diurno" | "pos-laboral";
  turmaSel: string;
  tipo: "frequencia" | "semestral" | "exame_final";
  /** As turmas desta pauta, para o selector de cima */
  onTurmas: (turmas: string[]) => void;
  userId: string | null;
}) {
  const [linhas, setLinhas] = useState<LinhaPauta[] | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [aActualizar, setAActualizar] = useState(false);
  const [procura, setProcura] = useState("");
  const [aEnviar, setAEnviar] = useState(false);
  // Assinatura do DP, quando a pauta está aprovada
  const [assinaturaDp, setAssinaturaDp] = useState<string | null>(null);
  const [dataPauta, setDataPauta] = useState("");
  // Nome do docente que aparece na pauta pública (escreve-o ele)
  const [nomeDocente, setNomeDocente] = useState("");
  const guardarNomeDocente = () => {
    if (nomeDocente.trim()) void fetch("/api/docencia-notas", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ curso, cadeiraCodigo, regime, docenteNome: nomeDocente }) });
  };
  // «Por aprovar» ou «Aprovada», conforme o Director Pedagógico
  const [estadoPauta, setEstadoPauta] = useState("");
  const [erroCarregar, setErroCarregar] = useState<string | null>(null);

  const [pendentes, setPendentes] = useState(0);
  const [aGuardar, setAGuardar] = useState(false);
  const chaveRef = useRef("");

  useEffect(() => {
    const avisar = (e: BeforeUnloadEvent) => {
      if ([...porGuardar.values()].some((m) => m.size)) e.preventDefault();
    };
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, []);

  useEffect(() => {
    let cancelado = false;
    setErroCarregar(null);

    const anoTurma = ano ?? 1;
    const chave = `pauta:${userId}:${curso}:${cadeiraCodigo}:${regime}:${anoTurma}`;
    const mostrar = ([turmaRaw, notas]: [EstudanteTurma[] | null, NotaEstudante[] | null]) => {
        const turma: (EstudanteTurma & { regime: RegimeCurso })[] = (turmaRaw ?? []).map((e) => ({
          ...e,
          regime,
        }));
        const porNumero = new Map<string, NotaEstudante>();
        for (const n of (notas ?? []).filter((n) => n.tipoPauta === "frequencia")) porNumero.set(n.numeroEstudante, n);
        const doTipo = (notas ?? []).filter((n) => n.tipoPauta === tipo);
        for (const n of doTipo) porNumero.set(n.numeroEstudante, n);

        const linhasIniciais: LinhaPauta[] = turma.map((aluno) => {
          const existente = porNumero.get(aluno.numeroEstudante);
          const { apelido, primeiroNome } = splitNome(aluno.nome);
          return {
            numeroEstudante: aluno.numeroEstudante,
            apelido,
            primeiroNome,
            regime: aluno.regime,
            turma: aluno.turma ?? null,
            estudanteId: existente?.estudanteId ?? null,
            teste1: existente?.teste1 !== null && existente?.teste1 !== undefined ? String(existente.teste1) : "",
            teste2: existente?.teste2 !== null && existente?.teste2 !== undefined ? String(existente.teste2) : "",
            trabalho: existente?.trabalho !== null && existente?.trabalho !== undefined ? String(existente.trabalho) : "",
            exame: existente?.exameNormal !== null && existente?.exameNormal !== undefined ? String(existente.exameNormal) : "",
            guardando: false,
            erro: null,
            ok: Boolean(existente),
          };
        });

        // Ordenar alfabeticamente por apelido
        linhasIniciais.sort((a, b) =>
          a.apelido.localeCompare(b.apelido, "pt", { sensitivity: "base" })
        );

        repartirTurmas(linhasIniciais.map((l) => l.turma)).forEach((t, i) => (linhasIniciais[i].turma = t));
        const porGravar = porGuardar.get(chave);
        setPendentes(porGravar?.size ?? 0);
        setLinhas(
          linhasIniciais.map((l) => {
            const p = porGravar?.get(l.numeroEstudante);
            return p ? { ...l, teste1: p.teste1, teste2: p.teste2, trabalho: p.trabalho, exame: p.exame } : l;
          })
        );
        setNomeDocente((notas ?? []).find((n) => n.docenteNome)?.docenteNome ?? "");
        setDataPauta(doTipo.map((n) => n.updatedAt).filter(Boolean).sort().pop() ?? "");
        const daTurma = tipo === "frequencia" ? [] : doTipo.filter((n) => linhasIniciais.some((l) => l.numeroEstudante === n.numeroEstudante));
        setEstadoPauta(daTurma.length ? (daTurma.every((n) => n.publicado) ? "Aprovada" : "Por aprovar") : "");
    };

    chaveRef.current = chave;
    const guardado = memoria.get(chave) ?? lerCache<[EstudanteTurma[] | null, NotaEstudante[] | null]>(chave);
    if (guardado) mostrar(guardado);
    else setLinhas(null);
    setCarregando(!guardado);
    setAActualizar(true);

    Promise.all([
      listarTurma(curso, regime, anoTurma),
      listarPautaCadeira(curso, cadeiraCodigo),
    ])
      .then((dados) => {
        if (cancelado) return;
        if (dados[1] === null) throw new Error("Falta a tabela das notas na base de dados");
        memoria.set(chave, dados);
        gravarCache(chave, dados);
        mostrar(dados);
        setAActualizar(false);
      })
      .catch((err) => {
        if (cancelado) return;
        setErroCarregar(err instanceof Error ? err.message : "Não foi possível carregar a turma.");
      })
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });

    return () => {
      cancelado = true;
    };
  }, [curso, cadeiraCodigo, ano, regime, tipo, userId]);

  useEffect(() => {
    setAssinaturaDp(null);
    if (estadoPauta !== "Aprovada") return;
    fetch("/api/pauta-final", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ curso, regime }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setAssinaturaDp(j?.imagens?.[j.assinaturas?.[cadeiraCodigo]] ?? null))
      .catch(() => {});
  }, [estadoPauta, curso, regime, cadeiraCodigo]);

  const guardarLinhaNoServidor = async (linha: LinhaPauta) => {
    setLinhas((prev) =>
      (prev ?? []).map((l) =>
        l.numeroEstudante === linha.numeroEstudante ? { ...l, guardando: true, erro: null } : l
      )
    );

    const estudanteId = linha.estudanteId; // sem ele, o servidor encontra a conta pelo número

    const calc = calcularResultadoPauta(linha.teste1, linha.teste2, linha.trabalho, linha.exame);
    const nomeCompleto = `${linha.primeiroNome} ${linha.apelido}`.trim();

    try {
      const res = await fetch("/api/docencia-notas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify({
          estudanteId,
          numeroEstudante: linha.numeroEstudante,
          nomeEstudante: nomeCompleto,
          curso,
          cadeiraCodigo,
          cadeiraNome,
          regime,
          ano,
          semestre,
          teste1: linha.teste1 || null,
          teste2: linha.teste2 || null,
          trabalho: linha.trabalho || null,
          exameNormal: linha.exame || null,
          mediaFinal: calc.mediaFinal,
          resultado: calc.resultado,
          docenteNome: nomeDocente,
          tipoPauta: tipo,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Não foi possível gravar.");
      if (tipo !== "frequencia") setEstadoPauta("Por aprovar");
      // Só sai da lista se entretanto não se digitou outra nota nesta linha
      const porGravar = porGuardar.get(chaveRef.current);
      const p = porGravar?.get(linha.numeroEstudante);
      if (p && (["teste1", "teste2", "trabalho", "exame"] as const).every((c) => p[c] === linha[c])) porGravar!.delete(linha.numeroEstudante);
      setPendentes(porGravar?.size ?? 0);

      setLinhas((prev) =>
        (prev ?? []).map((l) =>
          l.numeroEstudante === linha.numeroEstudante
            ? { ...l, estudanteId, guardando: false, ok: true, erro: null }
            : l
        )
      );
    } catch (err) {
      setLinhas((prev) =>
        (prev ?? []).map((l) =>
          l.numeroEstudante === linha.numeroEstudante
            ? {
                ...l,
                guardando: false,
                ok: false,
                erro: err instanceof Error ? err.message : "Não foi possível gravar.",
              }
            : l
        )
      );
    }
  };

  // Grava a pauta toda como semestral ou de exame final, para o DP assinar
  const enviarAoDirector = async () => {
    setAEnviar(true);
    const comNotas = (linhas ?? []).filter((l) => l.teste1 || l.teste2 || l.trabalho || l.exame);
    for (let i = 0; i < comNotas.length; i += 10) await Promise.all(comNotas.slice(i, i + 10).map(guardarLinhaNoServidor));
    setAEnviar(false);
  };

  const actualizarLinha = (numeroEstudante: string, patch: Partial<LinhaPauta>) => {
    const actual = (linhas ?? []).find((l) => l.numeroEstudante === numeroEstudante);
    if (!actual) return;
    const nova = { ...actual, ...patch, ok: false };
    const porGravar = porGuardar.get(chaveRef.current) ?? new Map<string, LinhaPauta>();
    porGravar.set(numeroEstudante, nova);
    porGuardar.set(chaveRef.current, porGravar);
    setPendentes(porGravar.size);
    setLinhas((prev) => (prev ?? []).map((l) => (l.numeroEstudante === numeroEstudante ? nova : l)));
  };

  const guardar = async () => {
    setAGuardar(true);
    const lista = [...(porGuardar.get(chaveRef.current)?.values() ?? [])];
    for (let i = 0; i < lista.length; i += 10) await Promise.all(lista.slice(i, i + 10).map(guardarLinhaNoServidor));
    setAGuardar(false);
  };

  // Antes dos retornos: é um efeito
  const chaveTurmas = [...new Set((linhas ?? []).map((l) => l.turma).filter((t): t is string => Boolean(t)))].sort().join("|");
  useEffect(() => onTurmas(chaveTurmas ? chaveTurmas.split("|") : []), [chaveTurmas, onTurmas]);

  if (carregando) {
    return <div className="p-8 text-center text-sm text-navy-900/60">A carregar a turma…</div>;
  }

  if (erroCarregar) {
    return (
      <div className="p-8 text-center border border-crimson/30 rounded bg-crimson/5">
        <p className="text-sm font-bold text-crimson flex items-center justify-center gap-1.5">
          <AlertTriangle size={16} /> Não foi possível carregar a turma
        </p>
        <p className="text-xs text-navy-900/60 mt-1">{erroCarregar}</p>
      </div>
    );
  }

  // Mais de uma turma: separadores com as turmas e a pauta de cada uma
  const turmas = chaveTurmas ? chaveTurmas.split("|") : [];
  const turmaActiva = turmas.includes(turmaSel) ? turmaSel : turmas[0] ?? "";
  const visiveis = turmas.length > 1 ? (linhas ?? []).filter((l) => l.turma === turmaActiva) : linhas ?? [];

  const termo = procura.trim().toLowerCase();
  // Numa pesquisa procura-se em todas as turmas
  const naTabela = (termo ? linhas ?? [] : visiveis).filter((l) => !termo || `${l.primeiroNome} ${l.apelido} ${l.numeroEstudante}`.toLowerCase().includes(termo));

  if (!linhas || linhas.length === 0) {
    return (
      <div className="p-8 text-center border border-navy-100 rounded bg-cream/40">
        <p className="text-sm font-bold text-navy-900">Sem turma registada para este regime</p>
        <p className="text-xs text-navy-900/60 mt-1">
          Ainda não há lista de estudantes para {cadeiraNome} neste regime — peça à secretaria para a carregar.
        </p>
      </div>
    );
  }

  const tituloRegime = regime === "diurno" ? "Laboral (Diurno)" : "Pós-Laboral";

  return (
    <div className="bg-white border border-navy-100 rounded-lg shadow-sm overflow-hidden">
      {/* Cabeçalho da pauta */}
      <div className="relative px-5 py-4 border-b border-navy-100">
        {estadoPauta && (
          <span className={`absolute right-5 top-3 whitespace-nowrap text-xs font-bold ${estadoPauta === "Aprovada" ? "text-leaf" : "text-amber-600"}`}>{estadoPauta}</span>
        )}
        <PautaCabecalho
          titulo={TITULOS[tipo]}
          curso={CURSOS_DOCENCIA.find((c) => c.slug === curso)?.titulo ?? curso}
          cadeira={cadeiraNome}
          ano={ano ?? undefined}
          semestre={semestre ?? undefined}
          regime={regime}
          docenteEditavel={{ valor: nomeDocente, onChange: setNomeDocente, onGuardar: guardarNomeDocente }}
        />
      </div>
      <div className="px-5 py-3 border-b border-navy-100 flex flex-col sm:flex-row sm:items-center gap-3">
        <input
          type="search"
          value={procura}
          onChange={(e) => setProcura(e.target.value)}
          aria-label="Procurar pelo nome e número do estudante"
          placeholder="Procurar pelo nome e número"
          className="esj-field w-full sm:w-72 bg-white border border-navy-100 rounded px-3 text-xs text-navy-900 outline-none focus:border-sky"
        />
        <span className="text-navy-900/50 font-sans font-normal text-xs sm:ml-auto">
          {naTabela.length} estudante{naTabela.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Tabela com cabeçalho fixo – scroll feito pela página */}
      <fieldset disabled={aActualizar} className="overflow-x-auto min-w-0">
        <table className="pauta-tabela pauta-compacta w-full min-w-[960px] text-left text-[11px] border-collapse">
          <thead className="sticky top-0 z-20">
            <tr className="bg-cream border-b-2 border-navy-100 text-navy-900/70 text-[10px] font-bold uppercase tracking-wider">
              <th className="p-2.5 text-center w-10 whitespace-nowrap border-r border-navy-100">#</th>
              <th className="p-2.5 !pr-3 w-px whitespace-nowrap border-r border-navy-100" title="Número de estudante">N.º Reg.</th>
              <th className="p-2.5 !pl-3 whitespace-nowrap">Nome completo</th>
              <th className="p-2.5 text-center w-20 whitespace-nowrap">1º Teste</th>
              <th className="p-2.5 text-center w-20 whitespace-nowrap">2º Teste</th>
              <th className="p-2.5 text-center w-20 whitespace-nowrap">Trabalho</th>
              <th className="p-2.5 text-center w-20 whitespace-nowrap">Exame</th>
              <th className="p-2.5 text-center w-16 whitespace-nowrap">Média</th>
              <th className="p-2.5 text-center w-36 whitespace-nowrap">Resultado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-100 text-navy-900">
            {naTabela.map((l, idx) => {
              const calc = calcularResultadoPauta(l.teste1, l.teste2, l.trabalho, l.exame);

              return (
                <tr
                  key={l.numeroEstudante}
                  className={`transition-colors hover:bg-sky/5 ${
                    idx % 2 === 1 ? "bg-slate-100/70" : "bg-white"
                  }`}
                >
                  {/* Nº de ordem */}
                  <td className="p-2 text-center font-mono text-navy-900/40 text-[13px] select-none border-r border-navy-100">
                    {idx + 1}
                  </td>
                  {/* Nº de estudante */}
                  <td className="p-2 font-mono font-bold text-sky whitespace-nowrap text-[13px] !pr-3 border-r border-navy-100">
                    {l.numeroEstudante}
                  </td>
                  <td className="pauta-nome p-2 text-navy-900 whitespace-nowrap">
                    {l.apelido.toUpperCase()}, {l.primeiroNome}
                  </td>

                  {/* 1º Teste */}
                  <td className="p-1.5 text-center">
                    <input
                      type="number"
                      min={0}
                      max={20}
                      step={0.1}
                      value={l.teste1}
                      onChange={(e) => actualizarLinha(l.numeroEstudante, { teste1: e.target.value })}
                      className="w-16 p-1.5 text-center bg-white border border-navy-100 rounded text-xs focus:outline-none focus:border-sky font-semibold"
                      placeholder="0-20"
                    />
                  </td>

                  {/* 2º Teste */}
                  <td className="p-1.5 text-center">
                    <input
                      type="number"
                      min={0}
                      max={20}
                      step={0.1}
                      value={l.teste2}
                      onChange={(e) => actualizarLinha(l.numeroEstudante, { teste2: e.target.value })}
                      className="w-16 p-1.5 text-center bg-white border border-navy-100 rounded text-xs focus:outline-none focus:border-sky font-semibold"
                      placeholder="0-20"
                    />
                  </td>

                  {/* Trabalho */}
                  <td className="p-1.5 text-center">
                    <input
                      type="number"
                      min={0}
                      max={20}
                      step={0.1}
                      value={l.trabalho}
                      onChange={(e) => actualizarLinha(l.numeroEstudante, { trabalho: e.target.value })}
                      className="w-16 p-1.5 text-center bg-white border border-navy-100 rounded text-xs focus:outline-none focus:border-sky font-semibold"
                      placeholder="0-20"
                    />
                  </td>

                  {/* Exame Normal / Recorrência (Ativo se Admitido ou Recorrência) */}
                  <td className="p-1.5 text-center">
                    <input
                      type="number"
                      min={0}
                      max={20}
                      step={0.1}
                      disabled={!calc.podeExame}
                      value={l.exame}
                      onChange={(e) => actualizarLinha(l.numeroEstudante, { exame: e.target.value })}
                      className={`w-16 p-1.5 text-center rounded text-xs font-semibold focus:outline-none ${
                        calc.podeExame
                          ? "bg-white border border-sky/50 text-sky focus:border-sky shadow-sm"
                          : "bg-slate-100 border border-slate-200 text-slate-400 cursor-not-allowed"
                      }`}
                      placeholder={calc.podeExame ? "0-20" : "—"}
                    />
                  </td>

                  {/* Média Calculada */}
                  <td className="p-2 text-center font-semibold text-xs tabular-nums">
                    {calc.mediaFinal !== null ? (
                      <span className={calc.mediaFinal >= 10 ? "text-leaf" : "text-crimson"}>
                        {calc.mediaFinal.toFixed(1)}
                      </span>
                    ) : (
                      <span className="text-navy-900/30">—</span>
                    )}
                  </td>

                  {/* Resultado Calculado Automaticamente */}
                  <td className={`p-2 text-center whitespace-nowrap font-semibold ${COR_RESULTADO[calc.resultado]}`}>{calc.resultado}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </fieldset>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between [&>div:first-child]:justify-center sm:[&>div:first-child]:justify-start">
        <AssinaturaDocente nome={nomeDocente} />
        {assinaturaDp ? (
          <div className="px-5 py-4 text-center text-[11px]">
            {dataPauta && <p className="font-bold">Maputo, {dataPorExtenso(dataPauta)}</p>}
            <p>Coordenação Pedagógica</p>
            <img src={assinaturaDp} alt="Assinatura do Director Pedagógico" className="mx-auto mt-2 h-36 w-56 object-contain" />
          </div>
        ) : null}
        <div className="mx-5 my-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:ml-auto">
        {(linhas ?? []).some((l) => l.erro) && (
          <p role="alert" className="text-xs font-semibold text-crimson">
            Não foi possível guardar: {(linhas ?? []).find((l) => l.erro)?.erro}
          </p>
        )}
          <button
            type="button"
            onClick={() => void guardar()}
            disabled={!pendentes || aGuardar || aActualizar}
            className="inline-flex items-center justify-center bg-sky hover:bg-navy-900 text-white text-xs font-bold px-4 h-9 rounded transition-colors whitespace-nowrap disabled:opacity-50"
          >
            {aGuardar ? "A guardar…" : "Guardar"}
          </button>
        {tipo !== "frequencia" && !estadoPauta && (
          <button
            type="button"
            onClick={() => void enviarAoDirector()}
            disabled={aEnviar || aActualizar}
            className="inline-flex items-center justify-center bg-leaf hover:bg-crimson text-white text-xs font-bold px-4 h-9 rounded transition-colors whitespace-nowrap disabled:opacity-50"
          >
            {aEnviar ? "A enviar…" : "Enviar ao Director"}
          </button>
        )}
        </div>
      </div>
    </div>
  );
}
