"use client";

import { Fragment, useEffect, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import Select from "@/components/Select";
import { numeroPedido, type Campo, type EstadoMinuta, type Minuta } from "@/lib/minutas";
import MinutasEstudante, { COR_ESTADO, dataCurta, useMinutas, type PedidoMinuta } from "@/components/MinutasEstudante";

const VAZIA: Minuta = { slug: "", titulo: "", destinatario: "", campos: [] };

/** Popup de criar e de editar uma minuta. */
function EditorMinuta({ minuta, fechar, gravado }: { minuta: Minuta; fechar: () => void; gravado: () => void }) {
  const [m, setM] = useState<Minuta>(minuta);
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);
  const mudar = (i: number, campo: Partial<Campo>) => setM({ ...m, campos: m.campos.map((c, n) => (n === i ? { ...c, ...campo } : c)) });

  const gravar = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErro("");
    const res = await fetch("/api/minutas-modelos", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(m) }).catch(() => null);
    const json = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) return setErro(json?.error || "Não foi possível gravar a minuta");
    gravado();
  };

  const rotulo = "block text-xs font-bold text-navy-900 mb-1";
  return (
    <div className="fixed inset-0 bg-navy-900/50 z-[180] flex items-center justify-center p-4">
      <form onSubmit={gravar} className="bg-white border border-navy-100 w-full max-w-md max-h-[90vh] overflow-y-auto p-[15px] space-y-3">
        <h3 className="border-b border-navy-100 pb-3 font-serif font-bold text-base text-navy-900">{m.slug ? "Editar minuta" : "Adicionar minuta"}</h3>
        <label className="block">
          <span className={rotulo}>Título *</span>
          <input required maxLength={200} value={m.titulo} onChange={(e) => setM({ ...m, titulo: e.target.value })} className="esj-field" />
        </label>
        <label className="block">
          <span className={rotulo}>Dirigida ao cargo de *</span>
          <input required maxLength={200} value={m.destinatario} onChange={(e) => setM({ ...m, destinatario: e.target.value })} className="esj-field" />
        </label>
        <label className="block">
          <span className={rotulo}>Anexo pedido (opcional)</span>
          <input maxLength={200} value={m.anexo ?? ""} onChange={(e) => setM({ ...m, anexo: e.target.value })} placeholder="Ex: Cópia do B.I." className="esj-field" />
        </label>
        <label className="flex items-center gap-2 text-xs text-navy-900">
          <input type="checkbox" checked={Boolean(m.semNumero)} onChange={(e) => setM({ ...m, semNumero: e.target.checked })} />
          Também pode ser enviada sem n.º de estudante
        </label>
        <div className="space-y-2 border-t border-navy-100 pt-3">
          <p className="text-xs font-bold text-navy-900">Campos a preencher, além dos dados pessoais</p>
          {m.campos.map((c, i) => (
            <div key={i} className="space-y-2">
              <div className="flex gap-2">
                <input aria-label="Nome do campo" placeholder="Nome do campo" value={c.rotulo} onChange={(e) => mudar(i, { rotulo: e.target.value })} className="esj-field min-w-0 flex-1" />
                <Select aria-label="Tipo de campo" value={c.tipo ?? ""} onChange={(e) => mudar(i, { tipo: (e.target.value || undefined) as Campo["tipo"] })} className="esj-field !w-32 shrink-0">
                  <option value="">Texto curto</option>
                  <option value="texto">Texto longo</option>
                  <option value="date">Data</option>
                  <option value="number">Número</option>
                  <option value="select">Escolha</option>
                </Select>
                <button type="button" aria-label="Retirar campo" onClick={() => setM({ ...m, campos: m.campos.filter((_, n) => n !== i) })} className="shrink-0 px-2 text-crimson">
                  <Trash2 size={14} />
                </button>
              </div>
              {c.tipo === "select" && (
                <input aria-label="Opções" placeholder="Opções separadas por vírgula" value={(c.opcoes ?? []).join(",")} onChange={(e) => mudar(i, { opcoes: e.target.value.split(",") })} className="esj-field" />
              )}
            </div>
          ))}
          <button type="button" onClick={() => setM({ ...m, campos: [...m.campos, { nome: "", rotulo: "" }] })} className="text-xs font-bold text-sky hover:underline">
            + Adicionar campo
          </button>
        </div>
        {erro && <p role="alert" className="text-xs text-crimson">{erro}</p>}
        <div className="flex justify-end gap-2 border-t border-navy-100 pt-3">
          <button type="button" onClick={fechar} className="h-9 whitespace-nowrap rounded border border-navy-100 px-3 text-xs font-semibold text-navy-900/70">
            Cancelar
          </button>
          <button type="submit" disabled={busy} className="h-9 whitespace-nowrap rounded bg-sky px-4 text-xs font-bold text-white disabled:opacity-50">
            {busy ? "A gravar…" : "Guardar"}
          </button>
        </div>
      </form>
    </div>
  );
}

/** As minutas electrónicas: ver, editar e adicionar. */
function ListaMinutas({ termo }: { termo: string }) {
  const { minutas, recarregar } = useMinutas();
  const [editar, setEditar] = useState<Minuta | null>(null);
  const [ver, setVer] = useState("");

  return (
    <>
      <button id="btn-adicionar-minuta" type="button" onClick={() => setEditar(VAZIA)} hidden />
      {ver ? (
        <MinutasEstudante key={ver} inicial={ver} previa={() => setVer("")} />
      ) : (
        <ul className="bg-white border border-navy-100 divide-y divide-navy-100">
          {minutas.filter((m) => m.titulo.toLowerCase().includes(termo)).map((m, i) => (
            <li key={m.slug} className={`flex items-center justify-between gap-3 px-4 py-3 text-[13px] text-navy-900 ${i % 2 ? "bg-[#f6f7f7]" : "bg-white"}`}>
              <span className="min-w-0">{m.titulo}</span>
              <span className="flex shrink-0 gap-4">
                <button type="button" onClick={() => setVer(m.slug)} className="text-xs font-bold text-sky hover:underline">
                  Ver
                </button>
                <button type="button" onClick={() => setEditar(m)} className="text-xs font-bold text-sky hover:underline">
                  Editar
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {editar && (
        <EditorMinuta
          minuta={editar}
          fechar={() => setEditar(null)}
          gravado={() => {
            setEditar(null);
            void recarregar();
          }}
        />
      )}
    </>
  );
}

/** Os pedidos por minuta que a secretaria vê e decide. */
export default function MinutasGestao({ onAction, pesquisa = "" }: { onAction: (m: string) => void; pesquisa?: string }) {
  const [pedidos, setPedidos] = useState<PedidoMinuta[] | null>(null);
  const [aberto, setAberto] = useState<number | null>(null);
  const [resposta, setResposta] = useState("");
  const [busy, setBusy] = useState(false);
  const { porSlug } = useMinutas();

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

  const termo = pesquisa.trim().toLowerCase();
  if (!pedidos) return <p className="text-sm text-navy-900/50">A carregar…</p>;
  if (pedidos.length === 0) return <ListaMinutas termo={termo} />;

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
            .filter((p) => !termo || `${numeroPedido(p.id)} ${porSlug(p.tipo)?.titulo ?? p.tipo} ${p.dados.Nome} ${p.dados["N.º de estudante"] ?? ""}`.toLowerCase().includes(termo))
            .map((p, i) => (
            <Fragment key={p.id}>
              <tr className={i % 2 ? "bg-[#f6f7f7]" : "bg-white"}>
                <td className="px-3 py-2 font-mono font-bold whitespace-nowrap">{numeroPedido(p.id)}</td>
                <td className="px-3 py-2 whitespace-nowrap">{dataCurta(p.criado_em)}</td>
                <td className="px-3 py-2 whitespace-nowrap">{porSlug(p.tipo)?.titulo ?? p.tipo}</td>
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
                    <p className="text-sm font-bold">Dirigido ao cargo de {porSlug(p.tipo)?.destinatario}</p>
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
    <ListaMinutas termo={termo} />
    </div>
  );
}
