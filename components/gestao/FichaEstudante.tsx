"use client";

import { dataPt, nomeSemestres, type RegistoPropina } from "@/lib/propinas";
import { umaPorCadeira } from "@/lib/nota-principal";
import { deLinha, resumoNotaParaEstudante, type NotaEstudante } from "@/lib/notas";
import { FormEvent, useEffect, useState } from "react";
import { CURSOS_DOCENCIA } from "@/lib/docencia";
import { estadoReal, listarSituacaoCompleta, type Defesa, type EstudanteSituacao } from "@/lib/situacao";
import { cmsError, saveSituacaoEstudante, type MatriculaEstado } from "@/lib/cms";
import { gestorSessao } from "@/lib/gestao-auth";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import Select from "@/components/Select";

const SEPARADORES = ["Situação", "Propinas", "Cadeiras e notas", "Pedidos"] as const;
type Propina = RegistoPropina;

const campo = "esj-field !h-9 !text-xs";
const th = "px-2 py-2 text-[13px] whitespace-nowrap";
const linha = "odd:bg-white even:bg-[#f6f9fc]";

/** Tudo sobre um estudante numa só página: situação, propinas por semestre, cadeiras e pedidos. */
export default function FichaEstudante({ numero, onAction }: { numero: string; onAction: (m: string) => void }) {
  const [row, setRow] = useState<EstudanteSituacao | null | undefined>(undefined);
  const [sep, setSep] = useState<(typeof SEPARADORES)[number]>("Situação");
  const [dados, setDados] = useState<[string, string][]>([]);
  const [notas, setNotas] = useState<NotaEstudante[] | null>(null);
  const [pedidos, setPedidos] = useState<any[] | null>(null);
  // null enquanto não se leu o histórico: gravar antes disso apagava-o
  const [propinas, setPropinas] = useState<Propina[] | null>(null);
  const [autor, setAutor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [regularizado, setRegularizado] = useState(true);
  const [matricula, setMatricula] = useState<MatriculaEstado>("activo");
  const [defesa, setDefesa] = useState<Defesa>("");
  const [observacao, setObservacao] = useState("");
  const [anoVisto, setAnoVisto] = useState(1);

  const carregar = () =>
    listarSituacaoCompleta()
      .then((lista) => {
        const r = lista.find((x) => x.numero.trim().toUpperCase() === numero.trim().toUpperCase()) ?? null;
        setRow(r);
        if (!r) return;
        setRegularizado(r.regularizado);
        setMatricula(r.matricula);
        setDefesa(r.defesa ?? "");
        setObservacao(r.observacao);
        setAnoVisto(r.ano || 1);
      })
      .catch((e) => {
        setRow(null);
        onAction(cmsError(e));
      });

  useEffect(() => {
    gestorSessao().then((s) => setAutor(s?.autor || s?.email || null));
    void carregar();
    const json = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error("Não foi possível ler os dados"))));
    const supabase = createBrowserSupabase();
    void json(`/api/propinas?numero=${encodeURIComponent(numero)}`).then((j) => setPropinas(j.registos)).catch((e) => onAction(e.message));
    // As mesmas pautas e a mesma regra do portal do estudante, para os dois mostrarem o mesmo
    void supabase
      .from("estudantes_notas")
      .select("*")
      .eq("numero_estudante", numero)
      .then(({ data, error }) => !error && setNotas(umaPorCadeira((data ?? []).map(deLinha), (n) => n.cadeiraCodigo, (n) => n.tipoPauta, (n) => n.publicado)));
    void (async () => {
      const conta = (await json(`/api/estudantes-contas?matricula=todos&q=${encodeURIComponent(numero)}`)).estudantes?.find(
        (e: any) => e.numeroEstudante === numero
      );
      const { data: turma } = await supabase.from("turma_estudantes").select("candidatura_protocolo").eq("numero_estudante", numero).limit(1);
      const protocolo = turma?.[0]?.candidatura_protocolo;
      const c = protocolo
        ? (await supabase.from("inscricoes").select("email, telefone, delegacao, nivel, ano_lectivo").eq("protocolo", protocolo).maybeSingle()).data
        : null;
      setDados(
        [
          ["E-mail da conta", conta?.temConta ? conta.email : "Sem conta"],
          ["E-mail da candidatura", c?.email],
          ["Telefone", c?.telefone],
          ["Delegação", c?.delegacao],
          ["Nível", c?.nivel],
          ["Ano lectivo", c?.ano_lectivo],
          ["Protocolo da candidatura", protocolo],
        ].map(([r, v]) => [r as string, (v as string) || "—"])
      );
      setPedidos(conta?.userId ? (await json(`/api/minutas?todos=1&utilizador=${conta.userId}`)).pedidos : []);
    })().catch((e) => onAction(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numero]);

  if (!row)
    return (
      <div className="space-y-4">
        <div className="gestao-list-card px-5 py-8 text-center text-xs text-navy-900/50">{row === undefined ? "" : "Estudante não encontrado"}</div>
      </div>
    );

  const real = estadoReal(row);
  const curso = CURSOS_DOCENCIA.find((c) => c.slug === row.curso)?.titulo || row.curso || "—";
  const regime = row.regime === "pos-laboral" ? "Pós-laboral" : row.regime === "diurno" ? "Laboral" : row.regime || "—";
  const anos = Array.from(new Set([...row.plano.map((c) => c.ano), row.ano || 1])).sort();
  const semestres = anos.flatMap((ano) => [1, 2].map((semestre) => ({ ano, semestre })));
  const propina = (ano: number, semestre: number): Propina =>
    propinas?.find((p) => p.ano === ano && p.semestre === semestre) ?? { ano, semestre, estado: "", valor: "", recibo: "", data: "" };
  const mudarPropina = (p: Propina, mudanca: Partial<Propina>) =>
    setPropinas((todas) => [...(todas ?? []).filter((x) => x.ano !== p.ano || x.semestre !== p.semestre), { ...p, ...mudanca }]);
  const cadeira = (codigo: string) => {
    const r = resumoNotaParaEstudante(notas?.find((n) => n.cadeiraCodigo === codigo));
    const nota = r.pautaFinalAprovada ? r.mediaFinal : r.notaFrequencia;
    const estado = r.resultado === "Aprovado" || r.resultado === "Dispensado" ? "Aprovada" : r.resultado === "Reprovado" || r.resultado === "Excluído" ? "Em falta" : r.temLancamento ? "Em frequência" : "Por fazer";
    return { nota: nota != null ? Number(nota).toFixed(1) : "—", estado };
  };

  const decidir = async (p: Propina, accao: "confirmar" | "recusar") => {
    setBusy(true);
    const res = await fetch("/api/propinas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ numero: row.numero, ano: p.ano, semestre: p.semestre, accao }),
    }).catch(() => null);
    const corpo = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) return onAction(corpo?.error || "Não foi possível gravar a decisão");
    setPropinas(corpo.registos);
    await carregar();
    const confirmado = corpo.regularizado
      ? "Pagamento confirmado, situação regularizada"
      : corpo.falhou
        ? "Pagamento confirmado, mas não foi possível actualizar a situação"
        : corpo.emDivida?.length
          ? `Pagamento confirmado. Ainda por pagar: ${nomeSemestres(corpo.emDivida)}`
          : "Pagamento confirmado. Sem o ano do estudante, a situação não mudou";
    onAction(accao === "confirmar" ? confirmado : "Comprovativo recusado");
  };

  const gravarSituacao = async (e: FormEvent) => {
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
        matriculaEstado: matricula,
        defesa: row.defesa === undefined ? undefined : defesa,
        updatedBy: autor || undefined,
      });
      await carregar();
      onAction("Situação do estudante gravada");
    } catch (error) {
      onAction(cmsError(error));
    } finally {
      setBusy(false);
    }
  };

  const gravarPropinas = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/propinas", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ numero: row.numero, registos: semestres.map((s) => propina(s.ano, s.semestre)) }),
    }).catch(() => null);
    setBusy(false);
    onAction(res?.ok ? "Propinas gravadas" : "Não foi possível gravar as propinas");
  };

  const botaoGravar = (desligado = false) => (
    <button type="submit" disabled={busy || desligado} className="h-9 bg-leaf px-4 text-xs font-semibold text-white whitespace-nowrap hover:bg-crimson disabled:opacity-60">
      {busy ? "A GRAVAR…" : "GRAVAR"}
    </button>
  );
  const pares = (itens: [string, string][]) => (
    <dl className="grid gap-px bg-navy-100 border border-navy-100 sm:grid-cols-2 lg:grid-cols-4 sm:[&>div:last-child]:col-span-2">
      {itens.map(([r, v]) => (
        <div key={r} className="bg-white px-3 py-2">
          <dt className="text-[13px] font-bold text-navy-900">{r}</dt>
          <dd className="text-xs text-navy-900/70 break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <div className="space-y-4">
      <div className="gestao-list-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div>
          <h2 className="font-serif text-lg lg:text-xl font-bold text-navy-900">{row.nome}</h2>
          <p className="text-xs text-navy-900/60">
            {row.numero} · {curso} · {regime} · {row.ano ? `${row.ano}º ano` : "—"}
          </p>
        </div>
        <span className={`text-xs font-bold whitespace-nowrap ${real.regular ? "text-leaf" : "text-crimson"}`}>{real.regular ? "Regularizado" : "Não regularizado"}</span>
      </div>

      <div>
      <div className="esj-separadores flex overflow-x-auto" role="tablist">
        {SEPARADORES.map((s) => (
          <button key={s} type="button" role="tab" aria-selected={sep === s} onClick={() => setSep(s)} className={`esj-separador !mb-0 !border-b ${sep === s ? "esj-separador-activo !bg-white !border-b-white" : "!border-b-navy-100"}`}>
            {s === "Propinas" && propinas?.some((p) => p.estado === "analise") ? "Propinas (por confirmar)" : s}
          </button>
        ))}
        <span className="min-w-0 flex-1 border-b border-navy-100" />
      </div>
      <div className="space-y-3 border border-t-0 border-navy-100 bg-white p-4">

      {sep === "Situação" && (
        <>
          <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs font-semibold">
            {[
              { ok: real.pago, texto: real.pago ? "Pagamento regularizado" : "Pagamento em falta" },
              { ok: real.cadeirasOk, texto: real.cadeirasOk ? "Cadeiras regularizadas" : "Cadeiras incompletas" },
              { ok: row.defesa === "defendeu" && real.cadeirasOk, texto: row.defesa === "defendeu" && real.cadeirasOk ? "Defesa feita" : "Defesa em falta" },
            ].map((i) => (
              <span key={i.texto} className={i.ok ? "text-leaf" : "text-crimson"}>{i.texto}</span>
            ))}
          </p>
          <form onSubmit={(e) => void gravarSituacao(e)} className="gestao-list-card flex flex-wrap items-center gap-3 px-4 py-3">
            <label className="flex h-9 items-center gap-2 text-xs font-semibold text-navy-900 whitespace-nowrap">
              <input type="checkbox" checked={regularizado} disabled title="Muda quando as propinas são pagas" className="accent-leaf" />
              Pagamento regularizado
            </label>
            <Select aria-label="Matrícula" value={matricula} onChange={(e) => setMatricula(e.target.value as MatriculaEstado)} className={`${campo} sm:!w-40`}>
              <option value="activo">Activo</option>
              <option value="trancado">Trancado</option>
              <option value="desistiu">Desistiu</option>
            </Select>
            {row.defesa !== undefined && (
              <Select aria-label="Defesa" disabled={matricula !== "activo"} value={defesa} onChange={(e) => setDefesa(e.target.value as Defesa)} className={`${campo} sm:!w-40`}>
                <option value="">Defesa</option>
                <option value="falta">Falta defender</option>
                <option value="defendeu">Defendeu</option>
              </Select>
            )}
            <input aria-label="Observação" value={observacao} onChange={(e) => setObservacao(e.target.value)} placeholder="Observação (ex.: n.º do recibo, data)" className={`${campo} sm:!w-40 sm:flex-1`} />
            {botaoGravar()}
          </form>
          {pares([["Número de estudante", row.numero], ["Curso", curso], ["Regime", regime], ["Ano", row.ano ? `${row.ano}º` : "—"], ...dados])}
        </>
      )}

      {sep === "Propinas" && (
        <form onSubmit={(e) => void gravarPropinas(e)} className="space-y-3">
          {propinas?.filter((p) => p.comprovativo && p.estado === "analise").map((p) => (
            <div key={`${p.ano}-${p.semestre}`} className="gestao-list-card flex flex-wrap items-center gap-3 px-4 py-3">
              <p className="flex-1 text-xs font-semibold text-navy-900">
                Comprovativo por confirmar: {p.ano}º ano, {p.semestre}º semestre · {p.valor} · enviado a {dataPt(p.data)}
              </p>
              <a href={`/api/propinas?numero=${encodeURIComponent(row.numero)}&ficheiro=${p.ano}-${p.semestre}`} target="_blank" rel="noopener noreferrer" className="h-9 inline-flex items-center border border-navy-100 px-4 text-xs font-semibold text-navy-900 whitespace-nowrap hover:border-sky">
                Ver comprovativo
              </a>
              <button type="button" disabled={busy} onClick={() => void decidir(p, "confirmar")} className="h-9 bg-leaf px-4 text-xs font-semibold text-white whitespace-nowrap hover:bg-crimson disabled:opacity-60">
                Confirmar
              </button>
              <button type="button" disabled={busy} onClick={() => void decidir(p, "recusar")} className="h-9 border border-navy-100 px-4 text-xs font-semibold text-crimson whitespace-nowrap hover:border-crimson disabled:opacity-60">
                Recusar
              </button>
            </div>
          ))}
          <div className="gestao-list-card overflow-x-auto">
            <table className="w-full min-w-[720px] text-xs">
              <thead>
                <tr className="gestao-list-header text-left">
                  {["Ano", "Semestre", "Estado", "Valor (MT)", "N.º do recibo", "Data de pagamento"].map((c) => (
                    <th key={c} className={th}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {semestres.map((s) => {
                  const p = propina(s.ano, s.semestre);
                  const nome = `${s.ano}º ano, ${s.semestre}º semestre`;
                  return (
                    <tr key={nome} className={linha}>
                      <td className="px-2 py-1.5 font-semibold text-navy-900 whitespace-nowrap">{s.ano}º ano</td>
                      <td className="px-2 py-1.5 text-navy-900/70 whitespace-nowrap">{s.semestre}º semestre</td>
                      <td className="px-2 py-1.5">
                        <Select aria-label={`Estado, ${nome}`} value={p.estado} onChange={(e) => mudarPropina(p, { estado: e.target.value as Propina["estado"] })} className={`${campo} !w-32`}>
                          <option value="">—</option>
                          <option value="pago">Pago</option>
                          <option value="falta">Em falta</option>
                          <option value="analise">Em análise</option>
                          <option value="recusado">Recusado</option>
                        </Select>
                      </td>
                      <td className="px-2 py-1.5">
                        <input aria-label={`Valor, ${nome}`} inputMode="decimal" value={p.valor} onChange={(e) => mudarPropina(p, { valor: e.target.value })} className={`${campo} !w-28`} />
                      </td>
                      <td className="px-2 py-1.5">
                        <input aria-label={`Recibo, ${nome}`} value={p.recibo} onChange={(e) => mudarPropina(p, { recibo: e.target.value })} className={`${campo} !w-40`} />
                      </td>
                      <td className="px-2 py-1.5">
                        <input aria-label={`Data, ${nome}`} type="date" value={p.data} onChange={(e) => mudarPropina(p, { data: e.target.value })} className={`${campo} !w-40`} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {botaoGravar(propinas === null)}
        </form>
      )}

      {sep === "Cadeiras e notas" && !notas && <div className="gestao-list-card px-5 py-8 text-center text-xs text-navy-900/50"></div>}

      {sep === "Cadeiras e notas" && notas && (
        <div className="space-y-3">
          <Select aria-label="Ano do curso" value={anoVisto} onChange={(e) => setAnoVisto(Number(e.target.value))} className={`${campo} !w-40`}>
            {anos.map((a) => (
              <option key={a} value={a}>{a}º ano</option>
            ))}
          </Select>
          <div className="grid gap-3 xl:grid-cols-2">
            {[1, 2].map((sem) => {
              const doSemestre = row.plano.filter((c) => c.ano === anoVisto && c.semestre === sem);
              return doSemestre.length ? (
                <div key={sem} className="gestao-list-card overflow-x-auto">
                  {/* larguras fixas: «Nota» e «Estado» alinham entre os dois semestres */}
                  <table className="w-full table-fixed text-xs">
                    <thead>
                      <tr className="gestao-list-header text-left">
                        <th className={th}>{sem}º semestre</th>
                        <th className={`${th} w-20 sm:w-28`}>Nota</th>
                        <th className={`${th} w-28 sm:w-36`}>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {doSemestre.map((c) => {
                        const { nota, estado } = cadeira(c.codigo);
                        return (
                          <tr key={c.codigo} className={linha}>
                            <td className="px-2 py-2 text-navy-900">{c.nome}</td>
                            <td className="px-2 py-2 text-navy-900/70">{nota}</td>
                            <td className={`px-2 py-2 font-bold whitespace-nowrap ${estado === "Aprovada" ? "text-leaf" : estado === "Em falta" ? "text-crimson" : estado === "Em frequência" ? "text-sky" : "text-navy-900/40"}`}>
                              {estado}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : null;
            })}
          </div>
        </div>
      )}

      {sep === "Pedidos" &&
        (!pedidos || pedidos.length === 0 ? (
          <div className="gestao-list-card px-5 py-8 text-center text-xs text-navy-900/50">{pedidos ? "Sem pedidos" : ""}</div>
        ) : (
          <div className="gestao-list-card overflow-x-auto">
            <table className="w-full min-w-[560px] text-xs">
              <thead>
                <tr className="gestao-list-header text-left">
                  {["Data", "Pedido", "Estado", "Resposta"].map((c) => (
                    <th key={c} className={th}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pedidos.map((p) => (
                  <tr key={p.id} className={linha}>
                    <td className="px-2 py-1.5 whitespace-nowrap">{new Date(p.criado_em).toLocaleDateString("pt-PT")}</td>
                    <td className="px-2 py-1.5 capitalize">{String(p.tipo).replace(/-/g, " ")}</td>
                    <td className="px-2 py-1.5 capitalize">{p.estado}</td>
                    <td className="px-2 py-1.5">{p.resposta || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
      </div>
    </div>
  );
}
