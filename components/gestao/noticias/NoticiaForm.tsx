"use client";

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { ArrowDown, ArrowUp, Calendar, ChevronUp, Crop, Eye, Key, RefreshCw, RotateCcw, Sun, Trash2 } from "lucide-react";
import { CarregandoTexto } from "@/components/Carregando";
import AdminSelect from "./AdminSelect";
import RedesCartao, { activa, REDES, type Partilha, type Rede } from "./RedesCartao";
import ImageChooser, { uploadToLibrary, type ChosenImage } from "./ImageChooser";
import CropDialog from "./CropDialog";
import NewsPreview from "./NewsPreview";
import { cropImage, type CropRect } from "@/lib/client-image";
import { paraHtmlEditor } from "@/lib/html-noticia";
import { CATEGORIAS_BASE, gravarNoticia, type EstadoNoticia, type NoticiaGestao } from "@/lib/noticias-gestao";
import { cmsError } from "@/lib/cms";

// O editor de texto é pesado e só corre no navegador
const RichEditor = dynamic(() => import("./RichEditor"), {
  ssr: false,
  loading: () => <div className="flex min-h-[360px] items-center justify-center text-[13px] text-[#50575e]">A carregar o editor de texto…</div>,
});

const ESTADOS: [EstadoNoticia, string][] = [
  ["publicado", "Publicar"],
  ["revisao", "Pendente para revisão"],
  ["rascunho", "Rascunho"],
  ["arquivado", "Arquivar"],
];
const ACCAO: Record<EstadoNoticia, string> = { publicado: "Publicar", revisao: "Enviar", rascunho: "Guardar", arquivado: "Arquivar", lixo: "Guardar" };

// Mudar a chave quando muda a ordem de origem, para ela valer mesmo em quem já tinha mexido nas caixas
const CARTOES = ["publicar", "imagem", "categorias", "redes"];
const ORDEM_KEY = "esj-noticia-cartoes-2";
const campo = "w-full border border-[#8c8f94] bg-white outline-none focus:border-[#159BDB] focus:ring-1 focus:ring-[#159BDB]";
const cartao = "bg-white border border-[#ccd0d4] rounded-[8px] shadow-sm";
const ligacao = "text-[13px] text-[#159BDB] underline underline-offset-2";

function BotaoFoto({ label, icon: Icon, onClick, className = "hover:bg-black/80" }: { label: string; icon: typeof Crop; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={`esj-btn-hover flex h-8 w-8 items-center justify-center bg-black/55 text-white ${className}`}>
      <Icon className="h-4 w-4" />
    </button>
  );
}

function Cabecalho({ titulo, aberto, alternar, subir, descer }: { titulo: string; aberto: boolean; alternar: () => void; subir?: () => void; descer?: () => void }) {
  return (
    <div className={`flex cursor-pointer items-center justify-between p-2.5 ${aberto ? "border-b border-[#ccd0d4]" : ""}`} onClick={alternar}>
      <h2 className="text-[14px] font-semibold text-[#1d2327]">{titulo}</h2>
      <div className="flex items-center gap-1">
        {([["cima", subir, ArrowUp], ["baixo", descer, ArrowDown]] as const).map(([dir, mover, Icon]) => (
          <button
            key={dir}
            type="button"
            disabled={!mover}
            title={`Mover para ${dir}`}
            aria-label={`Mover ${titulo} para ${dir}`}
            onClick={(e) => {
              e.stopPropagation();
              mover?.();
            }}
            className="p-0.5 text-gray-500 hover:text-[#1d2327] disabled:cursor-default disabled:opacity-30"
          >
            <Icon className="h-4 w-4" />
          </button>
        ))}
        <ChevronUp className={`h-4 w-4 text-gray-500 transition-transform ${aberto ? "" : "rotate-180"}`} />
      </div>
    </div>
  );
}

type Props = {
  noticia: NoticiaGestao | null;
  /** Categorias já usadas noutras notícias. */
  categoriasUsadas: string[];
  onSair: () => void;
  onAction: (mensagem: string) => void;
};

export default function NoticiaForm({ noticia, categoriasUsadas, onSair, onAction }: Props) {
  const [titulo, setTitulo] = useState(noticia?.title ?? "");
  const [conteudo, setConteudo] = useState(() => paraHtmlEditor((noticia?.body ?? []).join("\n")));
  const [resumo, setResumo] = useState(noticia?.excerpt ?? "");
  const [estado, setEstado] = useState<EstadoNoticia>(noticia?.estado && noticia.estado !== "lixo" ? noticia.estado : "publicado");
  const [categorias, setCategorias] = useState<string[]>(noticia?.categorias ?? []);
  const [destaque, setDestaque] = useState(noticia?.destaque ?? true);
  const [foto, setFoto] = useState(noticia && noticia.image !== "/studentes.jpg" ? noticia.image : "");
  const [legenda, setLegenda] = useState(noticia?.legenda ?? "");
  const [manterData, setManterData] = useState(!!noticia && (noticia.estado ?? "publicado") === "publicado");
  const [ocupado, setOcupado] = useState(false);
  const [escolher, setEscolher] = useState(false);
  const [recortar, setRecortar] = useState(false);
  const [preVer, setPreVer] = useState(false);
  const recorte = noticia?.recorte && noticia.recorte.url === noticia.image ? noticia.recorte : null;
  const [original, setOriginal] = useState<string | null>(recorte?.original ?? null);
  const [area, setArea] = useState<CropRect | null>(recorte?.rect ?? null);
  const [origemEdicao, setOrigemEdicao] = useState("");
  const [fechados, setFechados] = useState<Record<string, boolean>>({});
  const [ordem, setOrdem] = useState(CARTOES);
  const [novaCategoria, setNovaCategoria] = useState<string | null>(null);
  // Foto vinda do computador: aparece logo e segue para a biblioteca em segundo plano.
  const aEnviar = useRef<Promise<string> | null>(null);
  const tituloRef = useRef<HTMLTextAreaElement>(null);
  const [partilha, setPartilha] = useState<Partilha | null>(null);
  const [trocadas, setTrocadas] = useState<Rede[]>([]);
  // Notícia que já esteve no ar: as redes vêm desmarcadas
  const jaPublicada = !!noticia && (noticia.estado ?? "publicado") === "publicado";
  const redesMarcadas = (partilha?.networks ?? []).filter((n) => activa(n) && !n.shared && jaPublicada === trocadas.includes(n.network)).map((n) => n.network);

  const lerPartilha = () =>
    fetch(`/api/noticias/partilhar?slug=${encodeURIComponent(noticia?.slug ?? "")}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setPartilha(d))
      .catch(() => {});

  useEffect(() => {
    void lerPartilha();
    // Ao voltar do separador das ligações, lê outra vez
    const voltar = () => document.visibilityState === "visible" && void lerPartilha();
    document.addEventListener("visibilitychange", voltar);
    return () => document.removeEventListener("visibilitychange", voltar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activarRede = async (n: Rede) => {
    await fetch("/api/redes-sociais", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [n]: true }) });
    await lerPartilha();
  };

  /** A notícia já está no site: se a partilha falhar, a publicação não se desfaz */
  const partilhar = async (slug: string) => {
    try {
      const res = await fetch("/api/noticias/partilhar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, networks: redesMarcadas }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      return (d.results as { network: Rede; message: string }[]).map((r) => `${REDES[r.network].nome}: ${r.message}`).join(" · ");
    } catch (err) {
      return `Não foi possível partilhar nas redes (${(err as Error).message})`;
    }
  };

  useEffect(() => {
    try {
      const guardada: unknown = JSON.parse(localStorage.getItem(ORDEM_KEY) || "[]");
      if (!Array.isArray(guardada)) return;
      const validos = CARTOES.filter((c) => guardada.includes(c)).sort((a, b) => guardada.indexOf(a) - guardada.indexOf(b));
      setOrdem([...validos, ...CARTOES.filter((c) => !validos.includes(c))]);
    } catch {
      /* sem armazenamento: fica a ordem normal */
    }
  }, []);

  useLayoutEffect(() => {
    const el = tituloRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [titulo]);

  const mover = (chave: string, passo: -1 | 1) => {
    const outro = ordem[ordem.indexOf(chave) + passo];
    if (!outro) return undefined;
    return () => {
      const nova = ordem.map((c) => (c === chave ? outro : c === outro ? chave : c));
      setOrdem(nova);
      try {
        localStorage.setItem(ORDEM_KEY, JSON.stringify(nova));
      } catch {
        /* sem armazenamento */
      }
    };
  };
  const cabecalho = (chave: string, nome: string) => (
    <Cabecalho titulo={nome} aberto={!fechados[chave]} alternar={() => setFechados((f) => ({ ...f, [chave]: !f[chave] }))} subir={mover(chave, -1)} descer={mover(chave, 1)} />
  );

  const todasCategorias = Array.from(new Set([...CATEGORIAS_BASE, ...categoriasUsadas, ...categorias]));
  const marcarCategoria = (c: string) => setCategorias((l) => (l.includes(c) ? l.filter((x) => x !== c) : [...l, c]));
  const juntarCategoria = () => {
    const nome = (novaCategoria ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
    if (!nome) return;
    const final = todasCategorias.find((c) => c.toLowerCase() === nome.toLowerCase()) ?? nome.charAt(0).toUpperCase() + nome.slice(1);
    setCategorias((l) => (l.includes(final) ? l : [...l, final]));
    setNovaCategoria(null);
  };

  const escolhida = (img: ChosenImage) => {
    setFoto(img.url);
    aEnviar.current = null;
    if (!img.uploading) return;
    const envio = img.uploading;
    aEnviar.current = envio;
    envio
      .then((final) => {
        setOriginal((o) => (o === img.url ? final : o));
        if (aEnviar.current !== envio) return;
        aEnviar.current = null;
        setFoto((atual) => (atual === img.url ? final : atual));
      })
      .catch(() => onAction("Não foi possível enviar a foto para a biblioteca. Escolha-a de novo"));
  };
  const esquecerRecorte = () => {
    setOriginal(null);
    setArea(null);
  };
  const abrirRecorte = () => {
    setOrigemEdicao(original || foto);
    setRecortar(true);
  };
  const aplicarRecorte = async (rect: CropRect) => {
    setRecortar(false);
    try {
      // O recorte é sempre uma foto nova: a da biblioteca pode estar a ser usada noutros sítios
      const ficheiro = await cropImage(origemEdicao, rect, "destaque-recorte");
      escolhida({ url: URL.createObjectURL(ficheiro), uploading: uploadToLibrary(ficheiro, titulo) });
      setOriginal(origemEdicao);
      setArea(rect);
    } catch (err) {
      onAction((err as Error).message || "Não foi possível recortar a foto");
    }
  };
  const repor = () => {
    if (!original) return;
    escolhida({ url: original });
    esquecerRecorte();
  };

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) return onAction("Indique o título da notícia");
    if (estado !== "rascunho" && !resumo.trim()) return onAction("Escreva o resumo da notícia");
    setOcupado(true);
    try {
      let imagem = foto;
      if (aEnviar.current) imagem = await aEnviar.current;
      else if (imagem.startsWith("blob:")) throw new Error("A foto ainda não foi enviada. Escolha-a de novo");
      const slug = await gravarNoticia({
        slug: noticia?.slug,
        title: titulo.trim(),
        excerpt: resumo.trim(),
        html: conteudo,
        image: imagem,
        estado,
        categorias,
        destaque,
        legenda: imagem ? legenda.trim() : "",
        recorte: original && area ? { url: imagem, original, rect: area } : null,
        data: manterData ? noticia?.published_at : undefined,
      });
      const redes = estado === "publicado" && redesMarcadas.length ? ` · ${await partilhar(slug)}` : "";
      onAction((estado === "publicado" ? "A notícia foi publicada em /noticias" : "A notícia foi guardada") + redes);
      onSair();
    } catch (err) {
      onAction(err instanceof Error ? err.message : cmsError(err));
    } finally {
      setOcupado(false);
    }
  };

  const data = manterData && noticia ? noticia.published_at : new Date().toISOString();
  const botao = "esj-btn-hover h-9 rounded-[4px] px-4 text-[13px] font-medium disabled:opacity-50";
  const cartoes: Record<string, ReactNode> = {
    publicar: (
      <div key="publicar" className={cartao}>
        {cabecalho("publicar", "Publicar")}
        <div className={`space-y-2.5 p-3 text-[13px] text-[#50575e] ${fechados.publicar ? "hidden" : ""}`}>
          <div className="flex items-center gap-2">
            <Key className="h-4 w-4 shrink-0 text-gray-400" />
            <span>Estado:</span>
            <AdminSelect aria-label="Estado" compact value={estado} onChange={(e) => setEstado(e.target.value as EstadoNoticia)} className="h-8 min-w-0 flex-1 border border-[#8c8f94] bg-white !gap-1 px-1.5 text-[12px]">
              {ESTADOS.map(([v, nome]) => (
                <option key={v} value={v}>
                  {nome}
                </option>
              ))}
            </AdminSelect>
          </div>
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-gray-400" />
            <span>
              Visibilidade: <strong>{estado === "publicado" ? "Público" : "Privado"}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-gray-400" />
            <span>
              Data: <strong>{new Date(data).toLocaleDateString("pt-PT")}</strong>
            </span>
          </div>
          {noticia && (
            <label className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={manterData} onChange={(e) => setManterData(e.target.checked)} />
              Manter a data de publicação
            </label>
          )}
          <button type="button" onClick={() => setPreVer(true)} className={`block ${ligacao}`}>
            Pré-visualizar notícia
          </button>
        </div>
        <div className="flex gap-2 border-t border-[#ccd0d4] bg-[#f6f7f7] p-3">
          <button type="submit" disabled={ocupado} className={`${botao} flex-1 bg-[#159BDB] text-white`}>
            {ocupado ? "A guardar…" : noticia && estado === (noticia.estado ?? "publicado") ? "Actualizar" : ACCAO[estado]}
          </button>
          <button type="button" disabled={ocupado} onClick={onSair} className={`${botao} flex-1 border border-[#ccd0d4] bg-white text-[#50575e]`}>
            Cancelar
          </button>
        </div>
      </div>
    ),
    redes: partilha && (
      <div key="redes" className={cartao}>
        {cabecalho("redes", "Redes sociais")}
        <div className={`space-y-2 p-3 text-[13px] text-[#50575e] ${fechados.redes ? "hidden" : ""}`}>
          <RedesCartao
            partilha={partilha}
            marcadas={redesMarcadas}
            jaPublicada={jaPublicada}
            alternar={(n) => setTrocadas((l) => (l.includes(n) ? l.filter((x) => x !== n) : [...l, n]))}
            activar={(n) => void activarRede(n)}
          />
        </div>
      </div>
    ),
    categorias: (
      <div key="categorias" className={cartao}>
        {cabecalho("categorias", "Categorias")}
        <div className={`text-[13px] ${fechados.categorias ? "hidden" : ""}`}>
          <label className="flex cursor-pointer items-center gap-2 border-b border-[#ccd0d4] bg-[#fcf9e8] p-3">
            <input type="checkbox" checked={!destaque} onChange={(e) => setDestaque(!e.target.checked)} />
            <span className="font-semibold text-[#2c3338]">Não destacar notícia</span>
          </label>
          <div className="max-h-80 space-y-1.5 overflow-y-auto p-3">
            {todasCategorias.map((c) => (
              <label key={c} className="flex cursor-pointer items-start gap-2 text-[#2c3338]">
                <input type="checkbox" className="mt-0.5" checked={categorias.includes(c)} onChange={() => marcarCategoria(c)} />
                {c}
              </label>
            ))}
          </div>
          <div className="border-t border-[#f0f0f1] px-3 py-2.5">
            <button type="button" onClick={() => setNovaCategoria((v) => (v === null ? "" : null))} className={ligacao}>
              Adicionar categoria
            </button>
            {novaCategoria !== null && (
              <div className="mt-2 flex items-center gap-1.5">
                <input
                  autoFocus
                  aria-label="Nova categoria"
                  placeholder="Nova categoria"
                  maxLength={40}
                  value={novaCategoria}
                  onChange={(e) => setNovaCategoria(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    juntarCategoria();
                  }}
                  className="h-9 min-w-0 flex-1 rounded border border-[#8c8f94] px-2 text-[13px]"
                />
                <button type="button" onClick={juntarCategoria} className="esj-btn-hover h-9 shrink-0 rounded border border-[#ccd0d4] px-4 text-[13px] text-[#159BDB]">
                  Guardar
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    ),
    imagem: (
      <div key="imagem" className={cartao}>
        {cabecalho("imagem", "Imagem de destaque")}
        <div className={`p-3 ${fechados.imagem ? "hidden" : ""}`}>
          {foto ? (
            <div className="space-y-3">
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={foto} className="block h-auto w-full border border-[#ccd0d4]" alt="" />
                <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
                  <BotaoFoto label="Substituir" icon={RefreshCw} onClick={() => setEscolher(true)} />
                  <BotaoFoto label="Recortar" icon={Crop} onClick={abrirRecorte} />
                  <BotaoFoto label="Clarear" icon={Sun} onClick={abrirRecorte} />
                  {original && <BotaoFoto label="Repor" icon={RotateCcw} onClick={repor} />}
                  <BotaoFoto
                    label="Eliminar"
                    icon={Trash2}
                    className="hover:bg-[#d63638]"
                    onClick={() => {
                      aEnviar.current = null;
                      esquecerRecorte();
                      setFoto("");
                    }}
                  />
                </div>
              </div>
              <label className="block text-[12px] font-semibold text-[#50575e]">
                Legenda da foto
                <textarea rows={2} maxLength={300} value={legenda} onChange={(e) => setLegenda(e.target.value)} placeholder="Escreva a legenda da foto…" className="mt-1 w-full rounded border border-[#ccd0d4] p-2 text-[13px] font-normal text-[#2c3338]" />
              </label>
              {foto.startsWith("blob:") && <CarregandoTexto texto="A enviar para a biblioteca…" />}
            </div>
          ) : (
            <button type="button" onClick={() => setEscolher(true)} className={`text-left ${ligacao}`}>
              Definir imagem de destaque
            </button>
          )}
        </div>
      </div>
    ),
  };

  return (
    <div className="ec-admin ec-editor text-[#2c3338]">
      <h1 className="mb-4 text-[20px] font-normal text-[#1d2327] sm:text-[23px]">{noticia ? "Editar artigo" : "Adicionar artigo"}</h1>
      <form onSubmit={guardar} className="flex flex-col gap-5 lg:flex-row">
        <div className="min-w-0 flex-1 space-y-5">
          <textarea
            ref={tituloRef}
            rows={1}
            placeholder="Adicionar título"
            aria-label="Título"
            maxLength={200}
            value={titulo}
            onChange={(e) => setTitulo(e.target.value.replace(/\s*\n+\s*/g, " "))}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            className={`${campo} block min-h-[50px] resize-y rounded-[6px] px-3 py-2.5 text-[1.25rem] leading-snug`}
          />
          <div className={`${cartao} overflow-hidden`}>
            <RichEditor value={conteudo} newsTitle={titulo} onChange={setConteudo} />
          </div>
          <div className={`${cartao} overflow-hidden`}>
            <h2 className="border-b border-[#ccd0d4] p-3 text-[14px] font-semibold text-[#1d2327]">Excerto (Resumo)</h2>
            <div className="p-4">
              <textarea rows={3} aria-label="Resumo" value={resumo} onChange={(e) => setResumo(e.target.value)} className={`${campo} p-2 text-[14px]`} />
              <p className="mt-1 text-right text-[12px] text-[#646970]">Sem limite de texto: nos cartões mostram-se 2 linhas</p>
            </div>
          </div>
        </div>

        <div className="flex w-full flex-col gap-5 lg:w-[280px] lg:shrink-0">{ordem.map((c) => cartoes[c])}</div>
      </form>

      {preVer && (
        <NewsPreview title={titulo} category={categorias[0] ?? ""} date={data} summary={resumo} content={conteudo} image={foto} caption={legenda} onClose={() => setPreVer(false)} />
      )}
      {recortar && foto && <CropDialog src={origemEdicao} initial={original ? area : null} onConfirm={aplicarRecorte} onClose={() => setRecortar(false)} />}
      {escolher && (
        <ImageChooser
          title="Imagem de destaque"
          onClose={() => setEscolher(false)}
          onChoose={(img) => {
            esquecerRecorte();
            escolhida(img);
          }}
        />
      )}
    </div>
  );
}
