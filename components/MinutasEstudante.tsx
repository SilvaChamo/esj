"use client";

import { FormEvent, useEffect, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { ANEXO_MAX, ANEXO_TIPOS, COMUNS, MINUTAS_ELECTRONICAS, minutaPorSlug, numeroPedido, type Campo, type EstadoMinuta } from "@/lib/minutas";
import Select from "@/components/Select";

export type PedidoMinuta = {
  id: number;
  tipo: string;
  dados: Record<string, string>;
  estado: EstadoMinuta;
  resposta: string | null;
  criado_em: string;
  anexoUrl: string | null;
};

export const COR_ESTADO: Record<EstadoMinuta, string> = {
  Recebido: "text-navy-900/60",
  Aprovado: "text-emerald-700",
  Recusado: "text-crimson",
  "Em correcção": "text-amber-600",
};

export const dataCurta = (iso: string) => new Date(iso).toLocaleDateString("pt-PT");

/**
 * Minutas electrónicas: o estudante preenche, envia e acompanha. Com «secretaria»,
 * é só o formulário, preenchido pela secretaria em nome de um estudante.
 */
export default function MinutasEstudante({
  inicial = "",
  secretaria,
}: {
  inicial?: string;
  secretaria?: { fechar: () => void; enviado: (id: number) => void };
}) {
  const [slug, setSlug] = useState(inicial);
  const [correcao, setCorrecao] = useState<PedidoMinuta | null>(null);
  const [pedidos, setPedidos] = useState<PedidoMinuta[]>([]);
  const [temNumero, setTemNumero] = useState<boolean | null>(secretaria ? false : null);
  const [aviso, setAviso] = useState("");
  const [busy, setBusy] = useState(false);
  const minuta = minutaPorSlug(slug);

  const carregar = async () => {
    const res = await fetch("/api/minutas");
    const json = await res.json().catch(() => ({}));
    if (res.ok) setPedidos(json.pedidos);
    else setAviso(json.error || "Não foi possível carregar os pedidos");
  };

  useEffect(() => {
    if (secretaria) return;
    void carregar();
    void createBrowserSupabase()
      .auth.getUser()
      .then(({ data }) => setTemNumero(Boolean(data.user?.app_metadata?.esj_numero_estudante)));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const fechar = () => {
    secretaria?.fechar();
    setSlug("");
    setCorrecao(null);
  };

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!minuta) return;
    const form = new FormData(e.currentTarget);
    const ficheiro = form.get("anexo");
    if (ficheiro instanceof File && ficheiro.size > ANEXO_MAX) return setAviso("O anexo não pode passar de 5 MB");
    form.set("tipo", minuta.slug);
    if (correcao) form.set("id", String(correcao.id));
    setBusy(true);
    setAviso("");
    try {
      const res = await fetch("/api/minutas", { method: "POST", body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return setAviso(json.error || "Não foi possível enviar o pedido");
      if (secretaria) return secretaria.enviado(json.id);
      fechar();
      setAviso(`Pedido ${numeroPedido(json.id)} enviado`);
      await carregar();
    } catch {
      setAviso("Sem ligação, o pedido não foi enviado");
    } finally {
      setBusy(false);
    }
  };

  const campo = (c: Campo) => {
    const valor = correcao?.dados[c.rotulo] ?? "";
    return (
      <label key={c.nome} className={c.tipo === "texto" ? "block sm:col-span-2" : "block"}>
        <span className="block text-xs font-bold text-navy-900 mb-1">{c.rotulo}</span>
        {c.tipo === "texto" ? (
          <textarea name={c.nome} rows={4} maxLength={2000} required defaultValue={valor} className="esj-field-area" />
        ) : c.tipo === "select" ? (
          <Select name={c.nome} required defaultValue={valor} className="esj-field">
            <option value="">Escolher</option>
            {c.opcoes?.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </Select>
        ) : (
          <input name={c.nome} type={c.tipo ?? "text"} maxLength={200} required defaultValue={valor} className="esj-field" />
        )}
      </label>
    );
  };

  const semPermissao = !secretaria && minuta && temNumero === false && !minuta.semNumero;

  return (
    <div className="space-y-4">
      {aviso && (
        <p role="status" className="border border-navy-100 bg-white px-4 py-3 text-sm font-semibold text-navy-900">
          {aviso}
        </p>
      )}

      {minuta ? (
        <form key={`${minuta.slug}-${correcao?.id ?? 0}`} onSubmit={enviar} className="bg-white border border-navy-100 rounded-lg p-4 sm:p-6 space-y-4">
          <div>
            <h3 className="whitespace-nowrap font-serif font-bold text-[clamp(12px,calc(5vw-4px),18px)] md:text-xl lg:text-2xl text-navy-900">{minuta.titulo}</h3>
            <p className="text-sm text-navy-900/60 mt-1">Dirigido ao cargo de {minuta.destinatario} da ESJ</p>
          </div>
          {semPermissao ? (
            <p className="text-sm text-crimson">Este pedido é para estudantes com a conta aprovada pela secretaria</p>
          ) : (
            <>
              {temNumero && <p className="text-sm text-navy-900/60">O nome, o número, o curso, o ano e o regime seguem da sua conta</p>}
              <div className="grid sm:grid-cols-2 gap-3">
                {secretaria && (
                  <label className="block sm:col-span-2">
                    <span className="block text-xs font-bold text-navy-900 mb-1">N.º de estudante</span>
                    <input name="numero" required={!minuta.semNumero} maxLength={20} className="esj-field" />
                  </label>
                )}
                {temNumero === false && (!secretaria || minuta.semNumero) && (
                  <label className="block sm:col-span-2">
                    <span className="block text-xs font-bold text-navy-900 mb-1">Nome completo</span>
                    <input name="nome" required={!secretaria} maxLength={200} defaultValue={correcao?.dados.Nome ?? ""} className="esj-field" />
                  </label>
                )}
                {[...COMUNS, ...minuta.campos].map(campo)}
                {minuta.anexo && (
                  <label className="block sm:col-span-2">
                    <span className="block text-xs font-bold text-navy-900 mb-1">{minuta.anexo} (PDF, JPG ou PNG, até 5 MB)</span>
                    <input name="anexo" type="file" accept={ANEXO_TIPOS.join(",")} required={!correcao?.anexoUrl} className="block w-full text-sm" />
                  </label>
                )}
              </div>
            </>
          )}
          <div className="flex gap-2">
            {!semPermissao && (
              <button type="submit" disabled={busy || temNumero === null} className="h-9 whitespace-nowrap bg-navy-900 px-5 text-xs font-bold text-white disabled:opacity-50">
                {busy ? "A enviar…" : "Enviar pedido"}
              </button>
            )}
            <button type="button" onClick={fechar} className="h-9 whitespace-nowrap border border-navy-100 px-5 text-xs font-bold text-navy-900">
              Voltar
            </button>
          </div>
        </form>
      ) : (
        <ul className="border border-navy-100 divide-y divide-navy-100">
          {MINUTAS_ELECTRONICAS.map((m) => (
            <li key={m.slug} className="odd:bg-white even:bg-[#f6f7f7]">
              <button
                type="button"
                onClick={() => {
                  setSlug(m.slug);
                  setAviso("");
                }}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
              >
                <span className="text-sm font-semibold text-navy-900">{m.titulo}</span>
                <span className="text-xs font-bold text-sky whitespace-nowrap">Preencher</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {!minuta && pedidos.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-serif font-bold text-lg lg:text-2xl text-navy-900">Os meus pedidos</h3>
          {pedidos.map((p) => (
            <article key={p.id} className="bg-white border border-navy-100 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-navy-900">
                  {numeroPedido(p.id)} · {minutaPorSlug(p.tipo)?.titulo ?? p.tipo}
                </p>
                <span className={`text-xs font-bold ${COR_ESTADO[p.estado]}`}>{p.estado}</span>
              </div>
              <p className="text-xs text-navy-900/55">Enviado em {dataCurta(p.criado_em)}</p>
              {p.resposta && <p className="whitespace-pre-line border-l-4 border-crimson pl-3 text-sm text-navy-900">{p.resposta}</p>}
              {p.estado === "Em correcção" && (
                <button
                  type="button"
                  onClick={() => {
                    setCorrecao(p);
                    setSlug(p.tipo);
                    setAviso("");
                  }}
                  className="botao-card h-9 whitespace-nowrap border border-navy-900 px-4 text-xs font-bold text-navy-900"
                >
                  Corrigir e reenviar
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
