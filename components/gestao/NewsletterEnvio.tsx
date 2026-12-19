"use client";

// Newsletter como no painel dos jornais: fila do dia, agendamento, enviadas e subscritores
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, Save, Send, Trash2, X } from "lucide-react";
import { CarregandoTexto } from "@/components/Carregando";
import AdminSelect from "@/components/gestao/noticias/AdminSelect";

type Horario = { id: string; name?: string; repeat?: { days: number[] }; at: string; slugs: string[]; status: string; result?: string };
type Resumo = {
  subscribers: number;
  smtp: boolean;
  dailyAt: string;
  queue: { slug: string }[];
  preview: string;
  schedules: Horario[];
  history: { at: string; recipients: number; sent: number; failed: number; news: number; slugs: string[] }[];
  news: { slug: string; title: string }[];
};
type Separador = "fila" | "agenda" | "enviadas" | "subscritores";

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const fmt = (iso: string) => new Date(iso).toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Maputo" });
const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Maputo" });
const btn = "flex h-9 items-center gap-2 whitespace-nowrap px-4 text-[13px] disabled:opacity-50";
const contorno = `esj-btn-hover ${btn} border border-[#ccd0d4] bg-white hover:text-[color:var(--cor-principal)]`;
const cheio = `esj-btn-hover ${btn} bg-[var(--cor-principal)] text-white`;
const campo = "h-9 border border-[#8c8f94] bg-white px-3 text-[13px] outline-none focus:border-[color:var(--cor-principal)]";
const caixa = "border border-[#ccd0d4] bg-white p-4";
const vazio = "border border-[#ccd0d4] bg-white p-6 text-center text-[13px] text-[#50575e]";

export default function NewsletterEnvio({ onAction, subscritores }: { onAction: (m: string) => void; subscritores: ReactNode }) {
  const [data, setData] = useState<Resumo | null>(null);
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Separador>("fila");
  /** Envio à espera de confirmação: "fila" ou o id do horário */
  const [confirmar, setConfirmar] = useState("");
  const [novo, setNovo] = useState<{ name: string; dia: string; hora: string; fixo: boolean; days: number[] } | null>(null);
  const [diaria, setDiaria] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/newsletter", { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setData(d);
      setDiaria(hora(d.dailyAt));
    } catch (e) {
      setErro((e as Error).message || "Não foi possível carregar a newsletter");
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const agir = async (corpo: Record<string, unknown>, mensagem?: string) => {
    setBusy(true);
    setErro("");
    setConfirmar("");
    try {
      const res = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      if (d.result || mensagem) onAction(d.result || mensagem!);
      await load();
      return true;
    } catch (e) {
      setErro((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (!data) return erro ? <p className="text-[13px] text-[#d63638]">{erro}</p> : <CarregandoTexto texto="A carregar a newsletter…" />;

  const titulo = (slug: string) => data.news.find((n) => n.slug === slug)?.title ?? slug;
  const enviar = (chave: string, semNoticias: boolean, id?: string) =>
    confirmar === chave ? (
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <span>Enviar já a {data.subscribers} subscritores?</span>
        <button type="button" onClick={() => void agir({ accao: "enviar", id })} className={cheio}>
          Sim, enviar
        </button>
        <button type="button" onClick={() => setConfirmar("")} className={contorno}>
          Cancelar
        </button>
      </div>
    ) : (
      <button type="button" onClick={() => setConfirmar(chave)} disabled={busy || semNoticias || !data.subscribers || !data.smtp} className={contorno}>
        <Send className="h-4 w-4" /> {busy ? "A enviar…" : "Enviar agora"}
      </button>
    );
  const separadores: [Separador, string][] = [
    ["fila", `Notícias em fila (${data.queue.length})`],
    ["agenda", `Agendamento (${data.schedules.length + 1})`],
    ["enviadas", `Newsletters enviadas (${data.history.length})`],
    ["subscritores", `Lista de subscritores (${data.subscribers})`],
  ];

  return (
    <div className="ec-admin text-[#2c3338]">
      <div className="mb-6">
        <h1 className="text-lg md:text-xl lg:text-2xl font-bold text-[#1d2327]">Newsletter</h1>
        <p className="mt-1 text-[13px] text-[#50575e]">Subscritores do site, fila de notícias e envio diário às {hora(data.dailyAt)} (hora de Maputo)</p>
      </div>

      {(erro || !data.smtp) && (
        <p role="alert" className="mb-4 border border-red-200 border-l-4 border-l-red-600 bg-red-50 px-4 py-2 text-[13px] text-red-700">
          {erro || "O envio de correio não está configurado no servidor"}
        </p>
      )}

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          ["Subscritores", String(data.subscribers)],
          ["Notícias na fila", String(data.queue.length)],
          ["Último envio", data.history[0] ? fmt(data.history[0].at) : "Ainda nenhum"],
        ].map(([rotulo, valor]) => (
          <div key={rotulo} className="border border-[#ccd0d4] bg-white px-4 py-3">
            <div className="text-[12px] text-[#50575e]">{rotulo}</div>
            <div className="mt-1 text-xl text-[#1d2327]">{valor}</div>
          </div>
        ))}
      </div>

      <div className="flex overflow-x-auto">
        <div role="tablist" className="flex gap-1">
          {separadores.map(([chave, rotulo]) => (
            <button
              key={chave}
              type="button"
              role="tab"
              aria-selected={tab === chave}
              onClick={() => setTab(chave)}
              className={`esj-btn-hover h-9 whitespace-nowrap border border-b-0 px-3 text-[13px] ${tab === chave ? "border-[#ccd0d4] bg-white text-[#1d2327]" : "border-transparent text-[#50575e] hover:text-[color:var(--cor-principal)]"}`}
            >
              {rotulo}
            </button>
          ))}
        </div>
      </div>

      <div className={caixa}>
        {tab === "fila" && (
          <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px]">
                Fila para o envio das {hora(data.dailyAt)}: {data.queue.length} {data.queue.length === 1 ? "notícia" : "notícias"}
              </p>
              {enviar("fila", !data.queue.length)}
            </div>
            {data.preview ? <iframe title="Pré-visualização da newsletter" sandbox="" srcDoc={data.preview} className="h-[600px] w-full border border-[#ccd0d4]" /> : <div className={vazio}>Sem notícias novas desde o último envio</div>}
          </>
        )}

        {tab === "agenda" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-bold text-[#1d2327]">Horários agendados</h3>
              <button type="button" onClick={() => setNovo(novo ? null : { name: "", dia: "", hora: "18:30", fixo: false, days: [0, 1, 2, 3, 4, 5, 6] })} className={cheio}>
                {novo ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />} {novo ? "Fechar" : "Novo horário"}
              </button>
            </div>

            {novo && (
              <div className={`${caixa} space-y-2`}>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
                  <label className="flex h-9 cursor-pointer items-center gap-2">
                    <input type="checkbox" checked={novo.fixo} onChange={(e) => setNovo({ ...novo, fixo: e.target.checked })} /> Horário fixo (repete)
                  </label>
                  {novo.fixo &&
                    DIAS.map((d, i) => (
                      <label key={d} className="flex cursor-pointer items-center gap-1">
                        <input type="checkbox" checked={novo.days.includes(i)} onChange={() => setNovo({ ...novo, days: novo.days.includes(i) ? novo.days.filter((x) => x !== i) : [...novo.days, i] })} />
                        {d}
                      </label>
                    ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input aria-label="Nome do horário" placeholder="Nome (opcional), ex.: Hora matinal" maxLength={40} value={novo.name} onChange={(e) => setNovo({ ...novo, name: e.target.value })} className={`${campo} min-w-60 flex-1`} />
                  {!novo.fixo && <input type="date" aria-label="Dia" value={novo.dia} onChange={(e) => setNovo({ ...novo, dia: e.target.value })} className={campo} />}
                  <input type="time" aria-label="Hora" value={novo.hora} onChange={(e) => setNovo({ ...novo, hora: e.target.value })} className={campo} />
                  <button
                    type="button"
                    disabled={busy || !novo.hora || (novo.fixo ? !novo.days.length : !novo.dia)}
                    onClick={async () => {
                      const dia = novo.fixo ? "2030-01-01" : novo.dia;
                      if (await agir({ accao: "agendar", at: `${dia}T${novo.hora}:00+02:00`, name: novo.name, days: novo.fixo ? novo.days : undefined }, "Horário gravado")) setNovo(null);
                    }}
                    className={cheio}
                  >
                    <Save className="h-4 w-4" /> Gravar horário
                  </button>
                </div>
              </div>
            )}

            <div className={`${caixa} flex flex-wrap items-center justify-between gap-3`}>
              <p className="text-[13px]">
                <span className="font-bold">Envio diário</span> · Leva as notícias novas, todos os dias
              </p>
              <div className="flex items-center gap-2">
                <input type="time" aria-label="Hora do envio diário" value={diaria} onChange={(e) => setDiaria(e.target.value)} className={campo} />
                <button type="button" disabled={busy || !diaria} onClick={() => void agir({ accao: "hora", hora: diaria.split(":")[0], minuto: diaria.split(":")[1] }, "Hora do envio diário gravada")} className={contorno}>
                  <Save className="h-4 w-4" /> Gravar
                </button>
              </div>
            </div>

            {data.schedules.map((s) => (
              <section key={s.id} className={`${caixa} space-y-3`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[13px]">
                    <span className="font-bold">{s.name || "Envio agendado"}</span> · {fmt(s.at)}
                    {s.repeat ? ` (fixo: ${s.repeat.days.map((d) => DIAS[d]).join(", ")})` : ""}
                    {s.result ? ` · ${s.result}` : ""}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {enviar(s.id, !s.slugs.length, s.id)}
                    <button type="button" onClick={() => void agir({ accao: "apagar-agenda", id: s.id }, "Horário eliminado")} className={`${contorno} text-red-600`}>
                      <Trash2 className="h-4 w-4" /> Eliminar
                    </button>
                  </div>
                </div>
                <ul className="border border-[#ccd0d4] text-[13px]">
                  {s.slugs.length === 0 && <li className="p-2 text-[#50575e]">Ainda sem notícias</li>}
                  {s.slugs.map((slug, i) => (
                    <li key={slug} className={`flex items-center gap-1 p-2 ${i % 2 ? "bg-[#f9f9f9]" : "bg-white"}`}>
                      <span className="min-w-0 flex-1 truncate">{titulo(slug)}</span>
                      <button type="button" aria-label="Subir" disabled={i === 0} onClick={() => void agir({ accao: "alterar", id: s.id, move: { slug, dir: -1 } })} className="p-1 disabled:opacity-30">
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button type="button" aria-label="Descer" disabled={i === s.slugs.length - 1} onClick={() => void agir({ accao: "alterar", id: s.id, move: { slug, dir: 1 } })} className="p-1 disabled:opacity-30">
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button type="button" aria-label="Tirar" onClick={() => void agir({ accao: "alterar", id: s.id, remove: slug })} className="p-1 text-red-600">
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
                <AdminSelect aria-label="Juntar notícia" value="" onChange={(e) => e.target.value && void agir({ accao: "alterar", id: s.id, add: e.target.value })} className={`${campo} max-w-full`}>
                  <option value="">Juntar notícia</option>
                  {data.news
                    .filter((n) => !s.slugs.includes(n.slug))
                    .slice(0, 40)
                    .map((n) => (
                      <option key={n.slug} value={n.slug}>
                        {n.title}
                      </option>
                    ))}
                </AdminSelect>
              </section>
            ))}
          </div>
        )}

        {tab === "enviadas" &&
          (data.history.length === 0 ? (
            <div className={vazio}>Ainda não foi enviada nenhuma newsletter</div>
          ) : (
            <ul className="border border-[#ccd0d4] text-[13px]">
              {data.history.map((h, i) => (
                <li key={h.at} className={`flex flex-wrap items-center justify-between gap-3 p-4 ${i % 2 ? "bg-[#f9f9f9]" : "bg-white"}`}>
                  <div className="min-w-0">
                    <p className="text-[15px] text-[#1d2327]">{fmt(h.at)}</p>
                    <p className="text-[#50575e]">
                      Enviados: {h.sent} de {h.recipients} · Falhas: {h.failed} · {h.slugs.map(titulo).join(" · ")}
                    </p>
                  </div>
                  <button type="button" onClick={() => void agir({ accao: "apagar-envio", at: h.at }, "Envio eliminado da lista")} className={`${contorno} text-red-600`}>
                    <Trash2 className="h-4 w-4" /> Eliminar
                  </button>
                </li>
              ))}
            </ul>
          ))}

        {tab === "subscritores" && (data.subscribers ? subscritores : <div className={vazio}>Ainda não há subscritores</div>)}
      </div>
    </div>
  );
}
