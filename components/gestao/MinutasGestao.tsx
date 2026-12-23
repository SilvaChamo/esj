"use client";

import { Fragment, useEffect, useState } from "react";
import { secaoPorId } from "@/lib/ensino-docs";
import { MINUTAS_ELECTRONICAS, minutaPorSlug, numeroPedido, type EstadoMinuta } from "@/lib/minutas";
import MinutasEstudante, { COR_ESTADO, dataCurta, type PedidoMinuta } from "@/components/MinutasEstudante";

/** As mesmas minutas da página pública «Documentos». */
function MinutasPublicas({ usar, termo }: { usar: (slug: string) => void; termo: string }) {
  return (
    <ul className="bg-white border border-navy-100 divide-y divide-navy-100">
      {secaoPorId("minutas").items.filter((m) => m.label.toLowerCase().includes(termo)).map((m, i) => {
        const minuta = MINUTAS_ELECTRONICAS.find((e) => e.titulo === m.label);
        return (
        <li key={m.label} className={`flex items-center justify-between gap-3 px-4 py-3 text-[13px] text-navy-900 ${i % 2 ? "bg-[#f6f7f7]" : "bg-white"}`}>
          <span className="min-w-0">{m.label}</span>
          <span className="flex shrink-0 gap-4">
          {m.href && (
            <a
              href={/^https?:/i.test(m.href) ? `/api/documento?url=${encodeURIComponent(m.href)}` : m.href}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 text-xs font-bold text-sky hover:underline"
            >
              Ver
            </a>
          )}
          {minuta && (
            <button type="button" onClick={() => usar(minuta.slug)} className="text-xs font-bold text-sky hover:underline">
              Usar
            </button>
          )}
          </span>
        </li>
        );
      })}
    </ul>
  );
}

/** Os pedidos por minuta que a secretaria vê e decide. */
export default function MinutasGestao({ onAction, pesquisa = "" }: { onAction: (m: string) => void; pesquisa?: string }) {
  const [pedidos, setPedidos] = useState<PedidoMinuta[] | null>(null);
  const [aberto, setAberto] = useState<number | null>(null);
  const [resposta, setResposta] = useState("");
  const [busy, setBusy] = useState(false);
  const [usar, setUsar] = useState("");

  const carregar = async () => {
    const res = await fetch("/api/minutas?todos=1");
    const json = await res.json().catch(() => ({}));
    if (res.ok) return setPedidos(json.pedidos);
    setPedidos([]);
    onAction(json.error || "Não foi possível carregar os pedidos");
  };

  useEffect(() => {
    void carregar();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const decidir = async (id: number, estado: EstadoMinuta) => {
    setBusy(true);
    try {
      const res = await fetch("/api/minutas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, estado, resposta }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return onAction(json.error || "Não foi possível gravar a decisão");
      onAction(`Pedido ${numeroPedido(id)}: ${estado.toLowerCase()}`);
      setAberto(null);
      await carregar();
    } finally {
      setBusy(false);
    }
  };

  if (usar) {
    return (
      <MinutasEstudante
        inicial={usar}
        secretaria={{
          fechar: () => setUsar(""),
          enviado: (id) => {
            setUsar("");
            onAction(`Pedido ${numeroPedido(id)} registado`);
            void carregar();
          },
        }}
      />
    );
  }

  const termo = pesquisa.trim().toLowerCase();
  if (!pedidos) return <p className="text-sm text-navy-900/50">A carregar…</p>;
  if (pedidos.length === 0) return <MinutasPublicas usar={setUsar} termo={termo} />;

  const botao = "h-9 whitespace-nowrap px-4 text-xs font-bold disabled:opacity-50";

  return (
    <div className="space-y-6">
    <div className="bg-white border border-navy-100 overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-[13px] border-collapse">
        <thead>
          <tr className="bg-cream border-b-2 border-navy-100 text-[15px] font-bold text-navy-900/70">
            {["Pedido", "Data", "Minuta", "Nome", "N.º estudante", "Estado", ""].map((c, i) => (
              <th key={i} className="px-3 py-2.5 whitespace-nowrap">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-navy-100 text-navy-900">
          {pedidos
            .filter((p) => !termo || `${numeroPedido(p.id)} ${minutaPorSlug(p.tipo)?.titulo ?? p.tipo} ${p.dados.Nome} ${p.dados["N.º de estudante"] ?? ""}`.toLowerCase().includes(termo))
            .map((p, i) => (
            <Fragment key={p.id}>
              <tr className={i % 2 ? "bg-[#f6f7f7]" : "bg-white"}>
                <td className="px-3 py-2 font-mono font-bold whitespace-nowrap">{numeroPedido(p.id)}</td>
                <td className="px-3 py-2 whitespace-nowrap">{dataCurta(p.criado_em)}</td>
                <td className="px-3 py-2 whitespace-nowrap">{minutaPorSlug(p.tipo)?.titulo ?? p.tipo}</td>
                <td className="px-3 py-2 whitespace-nowrap">{p.dados.Nome}</td>
                <td className="px-3 py-2 whitespace-nowrap">{p.dados["N.º de estudante"] ?? "-"}</td>
                <td className={`px-3 py-2 font-bold whitespace-nowrap ${COR_ESTADO[p.estado]}`}>{p.estado}</td>
                <td className="px-3 py-2 text-right">
                  <button
                    type="button"
                    onClick={() => {
                      setAberto(aberto === p.id ? null : p.id);
                      setResposta(p.resposta ?? "");
                    }}
                    className="text-xs font-bold text-sky hover:underline"
                  >
                    {aberto === p.id ? "Fechar" : "Ver"}
                  </button>
                </td>
              </tr>
              {aberto === p.id && (
                <tr>
                  <td colSpan={7} className="px-4 py-4 space-y-3">
                    <p className="text-sm font-bold">Dirigido ao cargo de {minutaPorSlug(p.tipo)?.destinatario}</p>
                    <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-1">
                      {Object.entries(p.dados).map(([k, v]) => (
                        <div key={k} className="flex gap-2">
                          <dt className="text-navy-900/55">{k}:</dt>
                          <dd className="whitespace-pre-line">{v}</dd>
                        </div>
                      ))}
                    </dl>
                    {p.anexoUrl && (
                      <a href={p.anexoUrl} target="_blank" rel="noreferrer" className="inline-block text-xs font-bold text-sky hover:underline">
                        Ver anexo
                      </a>
                    )}
                    <label className="block max-w-2xl">
                      <span className="block text-xs font-bold mb-1">Resposta ao estudante</span>
                      <textarea value={resposta} onChange={(e) => setResposta(e.target.value)} rows={3} maxLength={2000} className="esj-field-area" />
                    </label>
                    <div className="flex gap-2">
                      <button type="button" disabled={busy} onClick={() => void decidir(p.id, "Aprovado")} className={`${botao} bg-navy-900 text-white`}>
                        Aprovar
                      </button>
                      <button type="button" disabled={busy} onClick={() => void decidir(p.id, "Em correcção")} className={`${botao} border border-navy-900 text-navy-900`}>
                        Pedir correcção
                      </button>
                      <button type="button" disabled={busy} onClick={() => void decidir(p.id, "Recusado")} className={`${botao} border border-crimson text-crimson`}>
                        Recusar
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
    <MinutasPublicas usar={setUsar} termo={termo} />
    </div>
  );
}
