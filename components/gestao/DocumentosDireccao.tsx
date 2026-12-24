"use client";

import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import Select from "@/components/Select";

type Documento = {
  id: number;
  tipo: "anuncio" | "comunicado";
  titulo: string;
  texto: string;
  estado: "por_assinar" | "publicado";
  criado_em: string;
  assinado_por: string | null;
  assinado_em: string | null;
  codigo: string | null;
};
type Rascunho = { id?: number; tipo: Documento["tipo"]; titulo: string; texto: string };

const TIPOS = { anuncio: "Anúncio", comunicado: "Comunicado" };
const dia = (d: string) => new Date(d).toLocaleDateString("pt-PT");
const botao = "inline-flex h-9 items-center gap-1.5 whitespace-nowrap px-4 text-xs font-bold disabled:opacity-50";

async function pedir(url: string, init?: RequestInit) {
  const res = await fetch(url, init);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Não foi possível concluir o pedido");
  return json;
}
const enviar = (corpo: object) => pedir("/api/documentos-direccao", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });

/** Anúncios e comunicados: produzem-se aqui, o Director assina e publica; baixam-se só no site público. */
export default function DocumentosDireccao({ tipo, onAction }: { tipo: Documento["tipo"]; onAction: (m: string) => void }) {
  const nome = TIPOS[tipo].toLowerCase();
  const [docs, setDocs] = useState<Documento[] | null>(null);
  const [aviso, setAviso] = useState("");
  const [dp, setDp] = useState(false);
  const [temAssinatura, setTemAssinatura] = useState(false);
  const [comImagem, setComImagem] = useState(false);
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);
  const [aVer, setAVer] = useState<Documento | null>(null);
  const [busy, setBusy] = useState(false);

  const carregar = () =>
    pedir("/api/documentos-direccao")
      .then((j) => {
        setDocs(j.documentos.filter((d: Documento) => d.tipo === tipo));
        setDp(j.dp);
        setTemAssinatura(j.temAssinatura);
        setAviso("");
      })
      .catch((e) => {
        setDocs([]);
        setAviso(e.message);
      });

  useEffect(() => {
    void carregar();
  }, []);

  const fazer = async (accao: () => Promise<unknown>, mensagem: string) => {
    setBusy(true);
    try {
      await accao();
      onAction(mensagem);
      setRascunho(null);
      await carregar();
    } catch (e) {
      onAction(e instanceof Error ? e.message : "Não foi possível concluir o pedido");
    } finally {
      setBusy(false);
    }
  };

  const gravar = (e: FormEvent) => {
    e.preventDefault();
    void fazer(() => enviar({ acao: "gravar", ...rascunho }), "Documento guardado");
  };

  const assinar = () => {
    if (!window.confirm("Assinar e publicar no site? Depois de assinado, o documento não se altera")) return;
    void fazer(async () => {
      const { id } = await enviar({ acao: "gravar", ...rascunho });
      await enviar({ acao: "assinar", id, comImagem: comImagem && temAssinatura });
    }, "Documento assinado e publicado");
  };

  const eliminar = (id: number, fechar: () => void) => {
    if (!window.confirm("Eliminar este documento?")) return;
    void fazer(async () => {
      await pedir(`/api/documentos-direccao?id=${id}`, { method: "DELETE" });
      fechar();
    }, "Documento eliminado");
  };

  const carregarAssinatura = (e: ChangeEvent<HTMLInputElement>) => {
    const ficheiro = e.target.files?.[0];
    e.target.value = "";
    if (!ficheiro) return;
    const leitor = new FileReader();
    leitor.onload = () => void fazer(() => enviar({ acao: "assinatura", imagem: leitor.result }), "Assinatura guardada");
    leitor.readAsDataURL(ficheiro);
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-navy-900/55">{dp ? "" : "Só o Director Pedagógico assina e publica"}</p>
        <div className="flex flex-wrap gap-2">
          {dp && (
            <label className={`${botao} cursor-pointer border border-navy-100 bg-white text-navy-900`}>
              {temAssinatura ? "Mudar a minha assinatura" : "Carregar a minha assinatura"}
              <input type="file" accept="image/png,image/jpeg" onChange={carregarAssinatura} className="sr-only" />
            </label>
          )}
          <button type="button" onClick={() => setRascunho({ tipo, titulo: "", texto: "" })} className={`${botao} bg-navy-900 text-white`}>
            <Plus size={14} />
            Novo {nome}
          </button>
        </div>
      </div>

      {aviso && <p className="mb-3 text-sm text-crimson">{aviso}</p>}
      {!docs ? (
        <p className="text-sm text-navy-900/50">A carregar…</p>
      ) : docs.length === 0 ? (
        !aviso && <p className="text-sm text-navy-900/50">Ainda não há {nome}s</p>
      ) : (
        <ul className="divide-y divide-navy-100 border border-navy-100">
          {docs.map((d) => (
            <li key={d.id} className="odd:bg-white even:bg-[#f6f7f7]">
              <button
                type="button"
                onClick={() => (d.estado === "publicado" ? setAVer(d) : setRascunho({ id: d.id, tipo: d.tipo, titulo: d.titulo, texto: d.texto }))}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-navy-900">{d.titulo}</span>
                  <span className="mt-0.5 block text-xs text-navy-900/55">{dia(d.assinado_em ?? d.criado_em)}</span>
                </span>
                <span className={`shrink-0 whitespace-nowrap text-xs font-bold ${d.estado === "publicado" ? "text-leaf" : "text-amber-600"}`}>
                  {d.estado === "publicado" ? "Publicado" : "Por assinar"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {(rascunho || aVer) && (
        <div className="fixed inset-0 bg-navy-900/50 z-[200] flex items-center justify-center p-2 sm:p-4">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col bg-white border border-navy-100" role="dialog" aria-modal="true" aria-label="Documento">
            <div className="flex items-center justify-between gap-3 border-b border-navy-100 px-4 py-2">
              <h2 className="font-serif text-base font-bold text-navy-900">{aVer ? TIPOS[tipo] : `${rascunho?.id ? "Editar" : "Novo"} ${nome}`}</h2>
              <button type="button" onClick={() => (setRascunho(null), setAVer(null))} aria-label="Fechar" className="flex h-9 w-9 items-center justify-center border border-navy-100 text-navy-900">
                <X size={16} />
              </button>
            </div>
            {aVer ? (
              <div className="overflow-y-auto p-6 text-sm text-navy-900">
                <h3 className="text-center font-serif text-lg font-bold">{aVer.titulo}</h3>
                <p className="mt-4 whitespace-pre-wrap leading-relaxed">{aVer.texto}</p>
                <p className="mt-6 border-t border-navy-100 pt-3 text-xs text-navy-900/55">
                  Assinado electronicamente por {aVer.assinado_por} em {aVer.assinado_em && dia(aVer.assinado_em)} · Código {aVer.codigo}
                </p>
                {dp && (
                  <button type="button" disabled={busy} onClick={() => eliminar(aVer.id, () => setAVer(null))} className={`${botao} mt-4 border border-crimson/30 text-crimson`}>
                    Eliminar
                  </button>
                )}
              </div>
            ) : (
              rascunho && (
                <form onSubmit={gravar} className="space-y-3 overflow-y-auto p-4">
                  <input aria-label="Título" required placeholder="Título" className="esj-field" value={rascunho.titulo} onChange={(e) => setRascunho({ ...rascunho, titulo: e.target.value })} />
                  <textarea
                    aria-label="Texto"
                    required
                    rows={12}
                    placeholder="Texto do documento"
                    className="esj-field !h-auto"
                    value={rascunho.texto}
                    onChange={(e) => setRascunho({ ...rascunho, texto: e.target.value })}
                  />
                  <div className="flex flex-wrap justify-end gap-2">
                    {rascunho.id && (
                      <button type="button" disabled={busy} onClick={() => eliminar(rascunho.id!, () => setRascunho(null))} className={`${botao} mr-auto border border-crimson/30 text-crimson`}>
                        Eliminar
                      </button>
                    )}
                    <button type="submit" disabled={busy} className={`${botao} border border-navy-100 text-navy-900`}>
                      Guardar
                    </button>
                    {dp && temAssinatura && (
                      <Select aria-label="Assinatura" className="esj-field !w-60" value={comImagem ? "imagem" : ""} onChange={(e) => setComImagem(e.target.value === "imagem")}>
                        <option value="">Assinatura electrónica</option>
                        <option value="imagem">Com imagem da assinatura</option>
                      </Select>
                    )}
                    {dp && (
                      <button type="button" disabled={busy || !rascunho.titulo.trim() || !rascunho.texto.trim()} onClick={assinar} className={`${botao} bg-navy-900 text-white`}>
                        Assinar e publicar
                      </button>
                    )}
                  </div>
                </form>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
