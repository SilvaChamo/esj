"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Eye } from "lucide-react";
import Select from "@/components/Select";
import { confirmar } from "@/components/confirmar";
import { CONTA_BANCARIA, MPESA_PROPINAS, NOME_ESTADO, PROPINA_SEMESTRAL, dataPt, descarregarFactura, nomeSemestres, semestresEmDivida, type RegistoPropina } from "@/lib/propinas";

const SEPARADORES = ["Historial", "Efectuar Pagamento"] as const;
const FORMAS = (["M-Pesa", "Transferência bancária"] as const).filter((f) => f !== "M-Pesa" || MPESA_PROPINAS);
const SEMESTRES = [1, 2, 3, 4].flatMap((ano) => [1, 2].map((semestre) => ({ ano, semestre })));
const COR = { pago: "text-leaf", falta: "text-crimson", recusado: "text-crimson", analise: "text-sky", "": "text-navy-900/40" };

/** Propinas do estudante: historial (igual ao da secretaria) e pagamento por M-Pesa ou com comprovativo. */
export default function Propinas({
  regime,
  regularizado,
  nome,
  onRegularizado,
  detalhe,
}: {
  regime: string;
  regularizado: boolean;
  nome: string;
  onRegularizado: () => void;
  /** «ano-semestre» do pagamento aberto na sua página */
  detalhe?: string;
}) {
  const [sep, setSep] = useState<(typeof SEPARADORES)[number]>("Historial");
  const [registos, setRegistos] = useState<RegistoPropina[] | null>(null);
  const [numero, setNumero] = useState("");
  const [anoCurso, setAnoCurso] = useState<number | null>(null);
  const [falhas, setFalhas] = useState(0);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [escolhido, setEscolhido] = useState("");
  const [forma, setForma] = useState<(typeof FORMAS)[number]>("Transferência bancária");
  const [aPagar, setAPagar] = useState(false);

  const ordenar = (lista: RegistoPropina[]) => lista.slice().sort((a, b) => a.ano - b.ano || a.semestre - b.semestre);

  useEffect(() => {
    fetch("/api/propinas", { cache: "no-store" })
      .then(async (r) => {
        const corpo = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(corpo.error || "Não foi possível ler as propinas");
        setNumero(corpo.numero || "");
        setAnoCurso(corpo.ano ?? null);
        setRegistos(ordenar(corpo.registos));
      })
      .catch((e) => setErro(e.message));
  }, []);

  const estadoDe = (ano: number, semestre: number) => registos?.find((r) => r.ano === ano && r.semestre === semestre)?.estado ?? "";
  const porPagar = SEMESTRES.filter((s) => !["pago", "analise"].includes(estadoDe(s.ano, s.semestre)));
  // Primeiro o que está em dívida; senão o semestre a seguir ao último pago
  const ultimoPago = SEMESTRES.reduce((m, s, i) => (estadoDe(s.ano, s.semestre) === "pago" ? i : m), -1);
  const emDivida = semestresEmDivida(anoCurso, registos ?? []) ?? [];
  const sugerido =
    porPagar.find((s) => emDivida.some((d) => d.ano === s.ano && d.semestre === s.semestre)) ??
    porPagar.find((s) => ["falta", "recusado"].includes(estadoDe(s.ano, s.semestre))) ??
    porPagar.find((s) => SEMESTRES.indexOf(s) > ultimoPago) ??
    porPagar[0];
  const alvo = porPagar.find((s) => `${s.ano}-${s.semestre}` === escolhido) ?? sugerido;
  const valor = `${PROPINA_SEMESTRAL[regime === "pos-laboral" ? "pos-laboral" : "diurno"]} MT`;

  const pagar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!alvo) return;
    const dados = new FormData(e.currentTarget);
    dados.set("ano", String(alvo.ano));
    dados.set("semestre", String(alvo.semestre));
    dados.set("forma", forma);
    setAPagar(true);
    setErro("");
    setAviso("");
    const res = await fetch("/api/propinas", { method: "POST", body: dados }).catch(() => null);
    const corpo = await res?.json().catch(() => null);
    setAPagar(false);
    if (!res?.ok) {
      if (forma === "M-Pesa") setFalhas((n) => n + 1);
      return setErro(corpo?.error || "Não foi possível registar o pagamento");
    }
    setFalhas(0);
    setRegistos(ordenar(corpo.registos));
    setEscolhido("");
    if (forma === "M-Pesa") {
      // O número do recibo é o da factura que o sistema acabou de gerar
      const pago = (corpo.registos as RegistoPropina[]).find((r) => r.ano === alvo.ano && r.semestre === alvo.semestre);
      const texto = corpo.emDivida?.length ? `Recibo ${pago?.recibo}. Ainda por pagar: ${nomeSemestres(corpo.emDivida)}` : `Recibo ${pago?.recibo}, também no historial`;
      void confirmar("Pagamento confirmado", texto, "Baixar comprovativo", "OK", "bg-leaf hover:bg-crimson").then((baixar) => {
        if (baixar && pago) void descarregarFactura(pago, { numero, nome });
      });
    } else setAviso("Comprovativo enviado, aguarda a confirmação da secretaria");
    if (corpo.regularizado) onRegularizado();
  };

  const botaoAccao = "inline-flex items-center justify-center gap-1 h-9 whitespace-nowrap rounded border border-navy-100 px-3 text-xs font-semibold text-navy-900 hover:border-sky";
  const botaoLinha = "inline-flex items-center gap-1 h-6 whitespace-nowrap rounded border border-navy-100 px-2 text-xs font-semibold text-navy-900 hover:border-sky";

  if (detalhe) {
    const r = registos?.find((x) => `${x.ano}-${x.semestre}` === detalhe);
    const ficheiro = `/api/propinas?ficheiro=${detalhe}`;
    return (
      <div className="bg-white border border-navy-100 p-4 space-y-4 text-xs text-navy-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif font-bold text-base">{r ? `${r.ano}º Ano · ${r.semestre}º Semestre` : "Detalhes do pagamento"}</h2>
          <div className="flex gap-2">
            {r?.factura && (
              <button type="button" onClick={() => void descarregarFactura(r, { numero, nome })} className={botaoAccao}>
                <Download size={13} />
                Factura
              </button>
            )}
            <Link href="/estudantes/propinas" className={botaoAccao}>
              <ArrowLeft size={13} />
              Voltar
            </Link>
          </div>
        </div>
        {!r ? (
          <p role={erro ? "alert" : undefined} className="text-navy-900/60">{erro || (registos ? "Pagamento não encontrado" : "")}</p>
        ) : (
          <>
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 border-y border-navy-100 py-3">
              {[
                ["Valor", r.valor || "—"],
                ["Data", dataPt(r.data)],
                ["Estado", NOME_ESTADO[r.estado]],
                ["Método de pagamento", r.metodo ?? "—"],
                ["Recibo", r.recibo || "—"],
                ...(r.referencia ? [[r.metodo === "M-Pesa" ? "Referência M-Pesa" : "Número da referência", r.referencia]] : []),
              ].map(([rotulo, texto]) => (
                <div key={rotulo} className="min-w-0">
                  <dt className="text-navy-900/60">{rotulo}</dt>
                  <dd className="font-bold break-words">{texto}</dd>
                </div>
              ))}
            </dl>
            {r.comprovativo ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold">Comprovativo</h3>
                  <a href={ficheiro} target="_blank" rel="noopener noreferrer" className={botaoAccao}>
                    <Eye size={13} />
                    Abrir
                  </a>
                </div>
                {r.comprovativo.endsWith(".pdf") ? (
                  <iframe src={ficheiro} title="Comprovativo" className="w-full h-[70vh] border border-navy-100" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={ficheiro} alt="Comprovativo" className="max-w-full border border-navy-100" />
                )}
              </div>
            ) : (
              r.metodo === "Transferência bancária" && <p className="text-navy-900/60">Sem comprovativo anexado</p>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <>
      {/* Separadores no topo, como nas Pautas */}
      <div className="-mx-4 sm:-mx-5 -mt-4 sm:-mt-5 bg-white border-b border-navy-100 !px-4 sm:!px-5 pt-4 flex flex-wrap items-end justify-between gap-x-4">
        <div className="sm:hidden w-full mb-2">
          <Select aria-label="Secção das propinas" className="esj-field" value={sep} onChange={(e) => setSep(e.target.value as (typeof SEPARADORES)[number])}>
            {SEPARADORES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </div>
        <div className="hidden sm:flex gap-2 -mb-px" role="tablist">
          {SEPARADORES.map((s) => (
            <button key={s} type="button" role="tab" aria-selected={sep === s} onClick={() => setSep(s)} className={`esj-separador !mb-0 !text-xs !py-0 !h-8 !min-h-0 ${sep === s ? "esj-separador-activo" : ""}`}>
              {s}
            </button>
          ))}
        </div>
        <div className="order-first sm:order-none w-full sm:w-auto mb-2 flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
          <span className="text-xs text-navy-900/60">Propinas semestrais · Regime {regime === "pos-laboral" ? "Pós-Laboral" : "Laboral"}</span>
          <span
            className={`h-9 inline-flex items-center whitespace-nowrap rounded border px-3 text-xs font-bold ${
              regularizado ? "border-leaf/30 bg-leaf/10 text-leaf" : "border-crimson/30 bg-crimson/10 text-crimson"
            }`}
          >
            {regularizado ? "Situação regularizada" : "Situação não regularizada"}
          </span>
        </div>
      </div>

      <div className="mt-4 sm:mt-5 bg-white border border-navy-100">
      {erro && <p role="alert" className="p-4 text-center text-sm text-crimson">{erro}</p>}
      {aviso && sep === "Efectuar Pagamento" && <p role="status" className="p-4 text-center text-sm font-semibold text-leaf">{aviso}</p>}

      {!registos ? (
        !erro && <p className="p-4 text-center text-sm text-navy-900/60"></p>
      ) : sep === "Efectuar Pagamento" ? (
        !numero || !alvo ? (
          <p className="p-4 text-center text-sm text-navy-900/60">{numero ? "Não há semestres por pagar" : "A sua conta não tem número de estudante"}</p>
        ) : (
          <form onSubmit={(e) => void pagar(e)} className="p-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="block text-xs font-bold text-navy-900 mb-1.5">Semestre a pagar</span>
                <Select className="esj-field" value={`${alvo.ano}-${alvo.semestre}`} onChange={(e) => setEscolhido(e.target.value)}>
                  {porPagar.map((s) => (
                    <option key={`${s.ano}-${s.semestre}`} value={`${s.ano}-${s.semestre}`}>{`${s.ano}º Ano · ${s.semestre}º Semestre`}</option>
                  ))}
                </Select>
              </label>
              <label className="block">
                <span className="block text-xs font-bold text-navy-900 mb-1.5">Valor</span>
                <input className="esj-field !h-9" value={valor} readOnly />
              </label>
              <label className="block">
                <span className="block text-xs font-bold text-navy-900 mb-1.5">Forma de pagamento</span>
                <Select className="esj-field" value={forma} onChange={(e) => setForma(e.target.value as (typeof FORMAS)[number])}>
                  {FORMAS.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </Select>
              </label>
              {forma === "Transferência bancária" && (
                <label className="block">
                  <span className="block text-xs font-bold text-navy-900 mb-1.5">Número da referência</span>
                  <input name="referencia" required maxLength={60} placeholder="Número da referência da transferência" className="esj-field !h-9" />
                </label>
              )}
              {forma === "M-Pesa" && (
                <label className="block">
                  <span className="block text-xs font-bold text-navy-900 mb-1.5">Nº de referência</span>
                  <input className="esj-field !h-9" value={numero} readOnly />
                </label>
              )}
              <label className="block">
                <span className="block text-xs font-bold text-navy-900 mb-1.5">{forma === "M-Pesa" ? "Número M-Pesa" : "Anexar comprovativo"}</span>
                {forma === "M-Pesa" ? (
                  <input key="tel" name="telefone" type="tel" inputMode="numeric" required placeholder="Ex.: 84 000 0000" className="esj-field !h-9" />
                ) : (
                  <input key="doc" name="comprovativo" type="file" required accept="application/pdf,image/jpeg,image/png" className="esj-field !h-9 !py-1.5" />
                )}
              </label>
            </div>
            {forma === "Transferência bancária" && <p className="text-xs text-navy-900/70">{[...CONTA_BANCARIA, `Valor: ${valor}`].join(" · ")}</p>}
            {forma === "M-Pesa" && aPagar && <p role="status" className="text-xs text-navy-900/70">Enviámos o pedido de pagamento para o número indicado. Abra o pedido do M-Pesa no telemóvel e escreva lá o seu PIN (não é aqui no site). Pode demorar até 1 minuto</p>}
            <button type="submit" disabled={aPagar} className="h-9 bg-leaf px-4 text-xs font-bold text-white whitespace-nowrap rounded hover:bg-crimson disabled:opacity-60">
              {aPagar ? "A aguardar…" : forma === "M-Pesa" ? `Pagar ${valor}` : "Enviar comprovativo"}
            </button>
            {forma === "M-Pesa" && falhas >= 2 && (
              <button type="button" onClick={() => { setForma("Transferência bancária"); setErro(""); }} className="block text-xs font-bold text-navy-900/70 underline hover:text-sky">
                Já paguei por outra via: anexar o comprovativo
              </button>
            )}
          </form>
        )
      ) : registos.length === 0 ? (
        <p className="p-4 text-center text-sm text-navy-900/60">Ainda não há pagamentos registados</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs text-navy-900 border-collapse">
            <thead>
              <tr className="bg-cream/70 border-b border-navy-100 text-[13px] font-bold uppercase tracking-wider text-navy-900/70">
                <th className="px-3 py-2.5">Ano</th>
                <th className="px-3 py-2.5">Semestre</th>
                <th className="px-3 py-2.5 text-center">Valor</th>
                <th className="px-3 py-2.5 text-center">Recibo</th>
                <th className="px-3 py-2.5 text-center">Data</th>
                <th className="px-3 py-2.5 text-center">Estado</th>
                <th className="px-3 py-2.5 text-center">Método</th>
                <th className="px-3 py-2.5 text-center">Acção</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-100">
              {registos.map((r, i) => (
                <tr key={`${r.ano}-${r.semestre}`} className={i % 2 ? "bg-slate-100/70" : "bg-white"}>
                  <td className="px-3 py-2">{r.ano}º Ano</td>
                  <td className="px-3 py-2">{r.semestre}º Semestre</td>
                  <td className="px-3 py-2 text-center">{r.valor || "—"}</td>
                  <td className="px-3 py-2 text-center">{r.recibo || "—"}</td>
                  <td className="px-3 py-2 text-center whitespace-nowrap">{dataPt(r.data)}</td>
                  <td className={`px-3 py-2 text-center font-semibold whitespace-nowrap ${COR[r.estado]}`}>{NOME_ESTADO[r.estado]}</td>
                  <td className="px-3 py-2 text-center whitespace-nowrap">{r.metodo ?? "—"}</td>
                  <td className="px-3 py-1 text-center whitespace-nowrap">
                    <Link href={`/estudantes/propinas/${r.ano}-${r.semestre}`} className={botaoLinha}>
                      <Eye size={13} />
                      Ver detalhes
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </div>
    </>
  );
}
