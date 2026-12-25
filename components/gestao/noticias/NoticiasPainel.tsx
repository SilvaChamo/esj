"use client";

// Página de notícias igual à do painel dos jornais (painel único), sobre os dados da ESJ
import { Fragment, useEffect, useState } from "react";
import { AlertTriangle, Archive, Plus, Recycle, Trash2, Wrench, X } from "lucide-react";
import { CarregandoTexto } from "@/components/Carregando";
import AdminSelect from "./AdminSelect";
import NoticiaForm from "./NoticiaForm";
import {
  apagarNoticias,
  CATEGORIAS_BASE,
  ESTADO_NOME,
  gravarNoticia,
  listarNoticiasPainel,
  mudarEstado,
  type EstadoNoticia,
  type NoticiaGestao,
} from "@/lib/noticias-gestao";
import { cmsError } from "@/lib/cms";

type Vista = "activas" | "arquivado" | "lixo";
type Rapida = { slug: string; novoSlug: string; title: string; excerpt: string; estado: EstadoNoticia; categorias: string[]; data: string };

const POR_PAGINA = [30, 50, 100, 200, 0];
const POR_PAGINA_KEY = "esj-noticias-por-pagina";
const estadoDe = (n: NoticiaGestao): EstadoNoticia => n.estado ?? "publicado";
const temFoto = (n: NoticiaGestao) => !!n.image && n.image !== "/studentes.jpg";

// Medidas do painel dos jornais
const botaoTopo = "flex h-9 items-center justify-center gap-1.5 whitespace-nowrap px-4 text-sm font-normal md:h-8 md:px-2.5 md:text-[12px] min-[1500px]:h-9 min-[1500px]:px-4 min-[1500px]:text-sm";
const select = "h-9 md:h-8 md:min-w-0 md:text-[12px] min-[1500px]:h-9 min-[1500px]:text-sm border border-[#ccd0d4] text-sm bg-white px-2 outline-none focus:border-[color:var(--cor-principal)]";
const icone = "inline-flex h-9 w-9 shrink-0 items-center justify-center border md:h-8 md:w-8 min-[1500px]:h-9 min-[1500px]:w-9";
const botaoFiltro = "h-9 md:h-8 md:px-2 md:text-[12px] md:whitespace-nowrap min-[1500px]:h-9 min-[1500px]:px-4 min-[1500px]:text-sm px-4 text-sm font-semibold border";
const campo = "w-full h-8 px-2 border border-[#ccd0d4] bg-white text-[12px] min-[1500px]:text-sm";
const etiqueta = "block text-[11px] min-[1500px]:text-[12px] font-bold mb-1";
// Os títulos das colunas são sempre maiores do que o texto das linhas
const coluna = "p-3 px-2 min-[1500px]:px-3 text-[13px] min-[1500px]:text-[15px]";
const celula = "p-3 px-2 min-[1500px]:px-3 align-top text-[#50575e]";

/** Verificações simples do que ajuda uma notícia a ser encontrada. */
function verificacoes(n: NoticiaGestao) {
  return [
    { ok: n.title.length >= 30 && n.title.length <= 70, texto: `Título com ${n.title.length} letras (ideal: 30 a 70)` },
    { ok: (n.excerpt ?? "").length >= 70, texto: `Resumo com ${(n.excerpt ?? "").length} letras (mínimo: 70)` },
    { ok: temFoto(n), texto: "Imagem de destaque própria" },
    { ok: (n.categorias ?? []).length > 0, texto: "Pelo menos uma categoria" },
  ];
}

const fotoAbre = (src: string) =>
  new Promise<boolean>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = src;
  });

export default function NoticiasPainel({ onAction, onIrNewsletter }: { onAction: (m: string) => void; onIrNewsletter: () => void }) {
  const [itens, setItens] = useState<NoticiaGestao[] | null>(null);
  const [erro, setErro] = useState("");
  /** `undefined` = lista; `null` = notícia nova. */
  const [aEditar, setAEditar] = useState<NoticiaGestao | null | undefined>(undefined);
  const [vista, setVista] = useState<Vista>("activas");
  const [pesquisa, setPesquisa] = useState("");
  const [ano, setAno] = useState("");
  const [categoria, setCategoria] = useState("");
  const [semImagem, setSemImagem] = useState(false);
  /** Notícias cuja foto não abre; `null` = sem esse filtro. */
  const [partidas, setPartidas] = useState<string[] | null>(null);
  const [accao, setAccao] = useState("");
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(30);
  const [rapida, setRapida] = useState<Rapida | null>(null);
  const [novaCat, setNovaCat] = useState("");
  const [seo, setSeo] = useState<NoticiaGestao | null>(null);
  const [aApagar, setAApagar] = useState<string[] | null>(null);

  const carregar = () =>
    listarNoticiasPainel()
      .then((l) => {
        setItens(l);
        setErro("");
      })
      .catch((e) => {
        setItens([]);
        setErro(cmsError(e));
      });

  useEffect(() => {
    void carregar();
    const guardado = localStorage.getItem(POR_PAGINA_KEY);
    if (guardado !== null && POR_PAGINA.includes(Number(guardado))) setPorPagina(Number(guardado));
  }, []);

  const botaoNova = <button id="btn-criar-noticia" type="button" hidden onClick={() => setAEditar(null)} />;

  if (aEditar !== undefined) {
    return (
      <>
        {botaoNova}
        <NoticiaForm
          key={aEditar?.slug ?? "nova"}
          noticia={aEditar}
          categoriasUsadas={(itens ?? []).flatMap((n) => n.categorias ?? [])}
          onAction={onAction}
          onSair={() => {
            setAEditar(undefined);
            void carregar();
          }}
        />
      </>
    );
  }

  const todas = itens ?? [];
  const anos = Array.from(new Set(todas.map((n) => n.published_at.slice(0, 4)))).sort().reverse();
  const categorias = Array.from(new Set([...CATEGORIAS_BASE, ...todas.flatMap((n) => n.categorias ?? [])]));
  const filtradas = todas.filter((n) => {
    const estado = estadoDe(n);
    if (vista === "activas" ? estado === "arquivado" || estado === "lixo" : estado !== vista) return false;
    if (pesquisa && !n.title.toLowerCase().includes(pesquisa.trim().toLowerCase())) return false;
    if (ano && !n.published_at.startsWith(ano)) return false;
    if (categoria && !(n.categorias ?? []).includes(categoria)) return false;
    if (partidas && !partidas.includes(n.slug)) return false;
    return !semImagem || !temFoto(n);
  });
  const tamanho = porPagina || Math.max(filtradas.length, 1);
  const paginas = Math.max(1, Math.ceil(filtradas.length / tamanho));
  const actual = Math.min(pagina, paginas);
  const visiveis = filtradas.slice((actual - 1) * tamanho, actual * tamanho);

  const seta = (rotulo: string, sinal: string, destino: number, parada: boolean) => (
    <button
      type="button"
      title={rotulo}
      aria-label={rotulo}
      disabled={parada}
      onClick={() => setPagina(destino)}
      className="h-9 min-w-9 border border-[#ccd0d4] bg-white px-2 hover:border-[color:var(--cor-principal)] disabled:opacity-40 md:h-8 md:min-w-8 min-[1500px]:h-9 min-[1500px]:min-w-9"
    >
      {sinal}
    </button>
  );
  const setas = (
    <div className="flex items-center gap-1 whitespace-nowrap text-[13px] text-[#50575e] md:text-[12px] min-[1500px]:text-[13px]">
      {seta("Anterior", "‹", actual - 1, actual <= 1)}
      <span className="px-2 tabular-nums">
        {actual} / {paginas}
      </span>
      {seta("Seguinte", "›", actual + 1, actual >= paginas)}
    </div>
  );

  const executar = async (trabalho: () => Promise<unknown>, mensagem: string) => {
    try {
      await trabalho();
      setMarcadas([]);
      setAccao("");
      onAction(mensagem);
    } catch (e) {
      onAction(cmsError(e));
    }
    await carregar();
  };
  const mover = (slugs: string[], estado: EstadoNoticia, mensagem: string) => executar(() => mudarEstado(slugs, estado), mensagem);

  // Agendar na newsletter: escolher a que envio agendado se junta a notícia (só o administrador).
  const [sched, setSched] = useState<{ item: { id: string; title: string; slug: string }; slots: { id: string; name?: string; repeat?: { days: number[] }; at: string; slugs: string[] }[] | null; msg: string | null; err: boolean } | null>(null);
  const openSchedule = async (item: { id: string; title: string; slug: string }) => {
    setSched({ item, slots: null, msg: null, err: false });
    try {
      const res = await fetch('/api/admin/newsletter/agenda', { credentials: 'include', cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Erro ${res.status}.`);
      setSched({ item, slots: Array.isArray(body.schedules) ? body.schedules : [], msg: null, err: false });
    } catch (e) {
      setSched({ item, slots: [], msg: e instanceof Error ? e.message : 'Não foi possível carregar os horários', err: true });
    }
  };
  // Agendas marcadas no popup (as que já têm a notícia vêm marcadas); «Adicionar à agenda» aplica as diferenças
  const [agendasMarcadas, setAgendasMarcadas] = useState<string[]>([]);
  useEffect(() => {
    if (sched?.slots) setAgendasMarcadas(sched.slots.filter((x) => x.slugs.includes(sched.item.slug)).map((x) => x.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sched?.item.id, sched?.slots === null]);
  const eliminarAgenda = async (slotId: string) => {
    if (!sched?.slots) return;
    if (!(await confirmAsync('Eliminar este horário de envio? As notícias juntadas a ele deixam de seguir nele.'))) return;
    try {
      const res = await fetch('/api/admin/newsletter/agenda', { method: 'DELETE', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: slotId }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Erro ${res.status}.`);
      setAgendasMarcadas((m) => m.filter((id) => id !== slotId));
      setSched({ ...sched, slots: sched.slots.filter((x) => x.id !== slotId), msg: 'Horário eliminado', err: false });
    } catch (e) {
      setSched({ ...sched, msg: e instanceof Error ? e.message : 'Não foi possível eliminar o horário', err: true });
    }
  };
  const guardarAgendas = async () => {
    if (!sched?.slots) return;
    const slug = sched.item.slug;
    let slots = sched.slots;
    try {
      for (const x of sched.slots) {
        const has = x.slugs.includes(slug);
        const want = agendasMarcadas.includes(x.id);
        if (has === want) continue;
        const res = await fetch('/api/admin/newsletter/agenda', { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(want ? { id: x.id, add: slug } : { id: x.id, remove: slug }) });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || `Erro ${res.status}.`);
        slots = slots.map((y) => (y.id === x.id ? body.schedule : y));
      }
      // Gravado: o popup fecha sozinho (o X continua a fechá-lo sem gravar).
      setSched(null);
    } catch (e) {
      setSched({ ...sched, slots, msg: e instanceof Error ? e.message : 'Não foi possível actualizar as agendas', err: true });
    }
  };
  const [ask, setAsk] = useState<{ text: string; done: (ok: boolean) => void } | null>(null);
  const confirmAsync = (text: string) => new Promise<boolean>((done) => setAsk({ text, done }));

  const limparSeleccao = () => {
    setMarcadas([]);
    setAccao("");
    setPagina(1);
  };
  const abrirVista = (v: Vista) => {
    setVista((actualVista) => (actualVista === v ? "activas" : v));
    limparSeleccao();
  };

  const repararImagens = async () => {
    if (partidas) return setPartidas(null);
    onAction("A verificar as imagens…");
    const falhas = await Promise.all(todas.map(async (n) => (temFoto(n) && !(await fotoAbre(n.image)) ? n.slug : "")));
    const lista = falhas.filter(Boolean);
    if (!lista.length) return onAction("Todas as imagens abrem");
    setPartidas(lista);
    limparSeleccao();
    onAction("Abra cada notícia da lista e substitua a imagem");
  };

  const abrirRapida = (n: NoticiaGestao) => {
    setNovaCat("");
    setRapida({ slug: n.slug, novoSlug: n.slug, title: n.title, excerpt: n.excerpt, estado: estadoDe(n), categorias: n.categorias ?? [], data: n.published_at });
  };

  const gravarRapida = () => {
    const n = todas.find((x) => x.slug === rapida?.slug);
    if (!rapida || !n) return;
    if (!rapida.title.trim()) return onAction("Indique o título da notícia");
    void executar(
      () =>
        gravarNoticia({
          slug: n.slug,
          novoSlug: rapida.novoSlug,
          title: rapida.title.trim(),
          excerpt: rapida.excerpt.trim(),
          html: (n.body ?? []).join("\n"),
          image: n.image,
          estado: rapida.estado,
          categorias: rapida.categorias,
          destaque: n.destaque ?? true,
          legenda: n.legenda ?? "",
          recorte: n.recorte,
          data: rapida.data,
        }),
      "A notícia foi actualizada"
    ).then(() => setRapida(null));
  };

  const juntarCategoria = () => {
    const nome = novaCat.trim().replace(/\s+/g, " ").slice(0, 40);
    if (!nome || !rapida) return;
    const final = categorias.find((c) => c.toLowerCase() === nome.toLowerCase()) ?? nome.charAt(0).toUpperCase() + nome.slice(1);
    if (!rapida.categorias.includes(final)) setRapida({ ...rapida, categorias: [...rapida.categorias, final] });
    setNovaCat("");
  };

  return (
    <div className="ec-admin text-[#2c3338]">
      {botaoNova}

      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col items-stretch gap-3 [&>button]:justify-center sm:flex-row sm:flex-wrap sm:items-center md:flex-nowrap md:gap-2 min-[1500px]:gap-4">
          <h1 className="max-md:hidden w-full text-2xl font-normal sm:w-auto md:text-xl min-[1500px]:text-2xl">Notícias</h1>
          <button
            type="button"
            aria-pressed={!!partidas}
            onClick={() => void repararImagens()}
            className={`${botaoTopo} ${partidas ? "bg-amber-600" : "bg-amber-500 hover:bg-amber-600"} text-white`}
          >
            <Wrench className="h-4 w-4" />
            Reparar Imagens
          </button>
          <button type="button" onClick={() => setAEditar(null)} className={`${botaoTopo} border border-[color:var(--cor-principal)] bg-white text-[color:var(--cor-principal)] hover:bg-[#f6f7f7]`}>
            <Plus className="h-4 w-4" />
            Adicionar nova
          </button>
        </div>
        <div className="flex items-center gap-2 md:min-w-0 md:flex-1 md:justify-end">
          <input
            type="text"
            aria-label="Pesquisar artigos"
            placeholder="Pesquisar artigos"
            value={pesquisa}
            onChange={(e) => {
              setPesquisa(e.target.value);
              setPagina(1);
            }}
            className="h-9 w-full min-w-0 flex-1 border border-[#ccd0d4] px-3 text-sm outline-none focus:border-[color:var(--cor-principal)] md:h-8 md:max-w-64 md:text-[12px] min-[1500px]:h-9 min-[1500px]:text-sm"
          />
          {(["arquivado", "lixo"] as const).map((v) => (
            <button
              key={v}
              type="button"
              title={v === "lixo" ? "Lixo" : "Arquivadas"}
              aria-label={v === "lixo" ? "Lixo" : "Arquivadas"}
              aria-pressed={vista === v}
              onClick={() => abrirVista(v)}
              className={`${icone} ${vista === v ? "border-[color:var(--cor-principal)] bg-[var(--cor-principal)] text-white" : "border-[#ccd0d4] bg-white text-[#50575e] hover:bg-[#f6f7f7]"}`}
            >
              {v === "lixo" ? <Trash2 className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 md:flex md:flex-nowrap md:items-center md:gap-1.5 min-[1500px]:gap-2">
        <AdminSelect aria-label="Acções em massa" className={select} value={accao} onChange={(e) => setAccao(e.target.value)}>
          <option value="">Acções em massa</option>
          {vista !== "activas" && <option value="publicado">Repor e publicar</option>}
          {vista !== "arquivado" && <option value="arquivado">Arquivar</option>}
          {vista !== "lixo" ? <option value="lixo">Mover para o lixo</option> : <option value="apagar">Apagar de vez</option>}
        </AdminSelect>

        {marcadas.length > 0 && accao && (
          <button
            type="button"
            onClick={() => (accao === "apagar" ? setAApagar(marcadas) : void mover(marcadas, accao as EstadoNoticia, "Alteração aplicada"))}
            className={`${botaoFiltro} ${accao === "lixo" || accao === "apagar" ? "border-[#d63638] bg-[#d63638] text-white" : "border-[color:var(--cor-principal)] bg-[var(--cor-principal)] text-white"}`}
          >
            {accao === "arquivado" ? "Arquivar" : accao === "publicado" ? "Publicar" : "Eliminar"} ({marcadas.length})
          </button>
        )}
        {marcadas.length > 0 && (
          <button type="button" onClick={limparSeleccao} className={`${botaoFiltro} border-[#ccd0d4] bg-white text-[#50575e] hover:bg-[#f6f7f7]`}>
            Cancelar
          </button>
        )}

        <AdminSelect
          aria-label="Data"
          className={select}
          value={ano}
          onChange={(e) => {
            setAno(e.target.value);
            setPagina(1);
          }}
        >
          <option value="">Todas as datas</option>
          {anos.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </AdminSelect>
        <AdminSelect
          aria-label="Categoria"
          className={select}
          value={categoria}
          onChange={(e) => {
            setCategoria(e.target.value);
            setPagina(1);
          }}
        >
          <option value="">Todas as categorias</option>
          {categorias.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </AdminSelect>
        <button
          type="button"
          aria-pressed={semImagem}
          onClick={() => {
            setSemImagem((v) => !v);
            setPagina(1);
          }}
          className={`h-9 whitespace-nowrap border px-3 text-sm font-normal md:h-8 md:px-2 md:text-[12px] min-[1500px]:h-9 min-[1500px]:px-3 min-[1500px]:text-sm ${semImagem ? "border-amber-500 bg-amber-50 text-amber-700 shadow-inner" : "border-[#ccd0d4] bg-white text-[#2c3338] hover:bg-[#f6f7f7]"}`}
        >
          {semImagem ? "A mostrar sem imagem" : "Filtrar sem imagem"}
        </button>
      </div>

      <div className="overflow-x-auto border border-[#ccd0d4] bg-white">
        <table className="w-full min-w-[900px] max-md:!min-w-0 border-collapse text-[12px] min-[1500px]:text-[13px] [&_tr>*]:!px-[15px] [&_tr>*:first-child]:!px-2.5 [&_tr>*:not(:nth-child(2)):not([colspan])]:w-px [&_tr>*:nth-child(n+3)]:whitespace-nowrap [&_tr>*:nth-child(n+3)]:!pl-[7px] [&_tr>*:nth-child(n+3):not(:last-child)]:!pr-[8px]">
          <thead>
            <tr className="border-b border-[#ccd0d4] bg-white text-left font-bold text-[#2c3338]">
              <th className="w-10 p-2 text-center text-[13px] min-[1500px]:text-[15px]">
                <input
                  type="checkbox"
                  aria-label="Marcar todas"
                  checked={visiveis.length > 0 && visiveis.every((n) => marcadas.includes(n.slug))}
                  onChange={(e) => setMarcadas(e.target.checked ? visiveis.map((n) => n.slug) : [])}
                />
              </th>
              <th className={`${coluna} min-[1500px]:min-w-[300px]`}>Título</th>
              <th className={`${coluna} max-md:hidden`}>Categorias</th>
              <th className={coluna}>Data</th>
              <th className={coluna}>Hits</th>
              <th className={coluna}>SEO</th>
            </tr>
          </thead>
          <tbody>
            {itens === null ? (
              <tr>
                <td colSpan={6} className="p-10">
                  <CarregandoTexto texto="A carregar as notícias…" />
                </td>
              </tr>
            ) : erro ? (
              <tr>
                <td colSpan={6} className="bg-red-50 p-10 text-center font-medium text-red-600">
                  {erro}
                </td>
              </tr>
            ) : visiveis.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-10 text-center text-gray-500">
                  Nenhum artigo encontrado
                </td>
              </tr>
            ) : (
              visiveis.map((n, i) => {
                const pontos = verificacoes(n).filter((v) => v.ok).length;
                const estado = estadoDe(n);
                const data = new Date(n.published_at);
                const accoes: { rotulo: string; on?: () => void; href?: string; perigo?: boolean }[] = [
                  { rotulo: "Editar", on: () => setAEditar(n) },
                  { rotulo: "Edição rápida", on: () => abrirRapida(n) },
                  ...(vista === "activas"
                    ? [
                        { rotulo: "Lixo", perigo: true, on: () => void mover([n.slug], "lixo", "A notícia foi para o lixo") },
                        { rotulo: "Arquivar", on: () => void mover([n.slug], "arquivado", "A notícia foi arquivada") },
                      ]
                    : [{ rotulo: "Repor e publicar", on: () => void mover([n.slug], "publicado", "A notícia voltou a estar publicada") }]),
                  ...(vista === "lixo" ? [{ rotulo: "Apagar de vez", perigo: true, on: () => setAApagar([n.slug]) }] : []),
                  ...(estado === "publicado"
                    ? [
                        { rotulo: "Ver", href: `/noticias/${n.slug}` },
                        { rotulo: "Agendar", on: () => void openSchedule({ id: n.slug, title: n.title, slug: n.slug }) },
                      ]
                    : []),
                ];
                return (
                  <Fragment key={n.slug}>
                    <tr className={`group border-b border-[#f0f0f1] hover:bg-[#f6f7f7] ${marcadas.includes(n.slug) ? "bg-[#eaf6fc]" : i % 2 ? "bg-[#f9f9f9]" : "bg-white"}`}>
                      <td className="p-2 pt-4 text-center align-top">
                        <input
                          type="checkbox"
                          aria-label={`Marcar ${n.title}`}
                          checked={marcadas.includes(n.slug)}
                          onChange={(e) => setMarcadas((m) => (e.target.checked ? [...m, n.slug] : m.filter((x) => x !== n.slug)))}
                        />
                      </td>
                      <td className={celula}>
                        <div className="flex items-center gap-2 min-[1500px]:gap-3">
                          {temFoto(n) ? (
                            <div className="h-14 w-14 shrink-0 overflow-hidden border border-[#ccd0d4] bg-gray-50 shadow-sm">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={n.image} alt="" className="h-full w-full object-cover" />
                            </div>
                          ) : (
                            <div title="Sem imagem" className="flex h-14 w-14 shrink-0 items-center justify-center border border-dashed border-amber-300 bg-amber-50">
                              <AlertTriangle className="h-6 w-6 text-amber-500" />
                            </div>
                          )}
                          <div className="flex min-w-0 flex-col gap-1 max-md:w-[340px]">
                            <div className="flex items-center gap-2">
                              {estado === "arquivado" && <Recycle className="h-4 w-4 shrink-0 text-gray-400" />}
                              <button
                                type="button"
                                title={n.title}
                                onClick={() => setAEditar(n)}
                                className="noticia-titulo line-clamp-2 max-w-[520px] max-md:!max-w-full max-md:!block max-md:!w-full break-words text-left text-[12px] font-bold leading-snug text-[color:var(--cor-principal)] hover:text-[color:var(--cor-escura)] min-[1500px]:text-[14px]"
                              >
                                {n.title}
                              </button>
                            </div>
                            <div className="flex items-center gap-x-[3px] whitespace-nowrap max-md:flex-wrap max-md:gap-y-1 text-[10px] font-medium leading-none text-gray-500 max-md:!text-[10px] max-md:[&_:is(a,button)]:!text-[10px] md:invisible md:group-focus-within:visible md:group-hover:visible min-[1500px]:gap-x-1.5 min-[1500px]:text-[11px] [@media(hover:none)]:md:!visible">
                              {accoes.map((a, k) => (
                                <Fragment key={a.rotulo}>
                                  {k > 0 && <span className="text-gray-300">|</span>}
                                  {a.href ? (
                                    <a href={a.href} target="_blank" rel="noreferrer" className="hover:text-[color:var(--cor-principal)]">
                                      {a.rotulo}
                                    </a>
                                  ) : (
                                    <button type="button" onClick={a.on} className={a.perigo ? "hover:text-[#d63638]" : "hover:text-[color:var(--cor-principal)]"}>
                                      {a.rotulo}
                                    </button>
                                  )}
                                </Fragment>
                              ))}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className={`${celula} max-md:hidden`}>
                        {(n.categorias ?? []).length === 0
                          ? "Sem categoria"
                          : (n.categorias ?? []).map((c, k) => (
                              <Fragment key={c}>
                                {k > 0 && <span className="text-gray-400">, </span>}
                                <button type="button" onClick={() => setCategoria(c)} className="text-left text-[color:var(--cor-principal)] hover:text-[color:var(--cor-escura)]">
                                  {c}
                                </button>
                              </Fragment>
                            ))}
                      </td>
                      <td className={celula}>
                        <div className="flex flex-col leading-tight">
                          <span>{ESTADO_NOME[estado]}</span>
                          <span>
                            {data.toLocaleDateString("pt-PT")} às {data.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                      </td>
                      <td className={celula}>
                        <div className="flex flex-col items-start">
                          <svg className="mb-1 h-5 w-5 text-green-600" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                            <path d="M5 19h14V5H5v14zm2-2v-4h2v4H7zm4 0v-8h2v8h-2zm4 0v-6h2v6h-2z" />
                          </svg>
                          <span className="whitespace-nowrap text-[11px] font-bold text-[#1d2327] min-[1500px]:text-[13px]">{n.views ?? 0} leituras</span>
                        </div>
                      </td>
                      <td className={`${celula} pr-5`}>
                        <button
                          type="button"
                          title="Ver os detalhes de SEO"
                          onClick={() => setSeo(n)}
                          className={`inline-flex h-6 items-center border bg-white px-2 text-[11px] font-bold ${pontos >= 3 ? "border-[#2E9E4F] text-[#1f6b36]" : pontos === 2 ? "border-[#dba617] text-[#996800]" : "border-[#d63638] text-[#d63638]"}`}
                        >
                          {pontos >= 3 ? "Bom" : pontos === 2 ? "Razoável" : "Fraco"}
                        </button>
                        {pontos < 3 && (
                          <button type="button" onClick={() => setSeo(n)} className="mt-1 block text-[10px] leading-none text-[color:var(--cor-principal)] hover:underline">
                            Editar
                          </button>
                        )}
                      </td>
                    </tr>
                    {rapida?.slug === n.slug && (
                      <tr className="border-b border-[#ccd0d4] bg-[#f6f7f7]">
                        <td colSpan={6} className="p-6 max-md:p-3">
                          <h4 className="mb-4 text-[13px] font-bold uppercase text-[#1d2327] min-[1500px]:text-[14px]">Edição Rápida</h4>
                          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
                            <div className="space-y-4">
                              <label className="block">
                                <span className={etiqueta}>Título</span>
                                <input type="text" value={rapida.title} onChange={(e) => setRapida({ ...rapida, title: e.target.value })} className={campo} />
                              </label>
                              <label className="block">
                                <span className={etiqueta}>Slug</span>
                                <input type="text" value={rapida.novoSlug} onChange={(e) => setRapida({ ...rapida, novoSlug: e.target.value })} className={campo} />
                              </label>
                            </div>
                            <div>
                              <span className={etiqueta}>Categorias</span>
                              <div className="h-32 max-h-[70vh] min-h-24 resize-y overflow-y-auto border border-[#ccd0d4] bg-white p-2">
                                {Array.from(new Set([...categorias, ...rapida.categorias])).map((c) => (
                                  <label key={c} className="flex items-center gap-2 py-0.5 text-[12px] min-[1500px]:text-sm">
                                    <input
                                      type="checkbox"
                                      checked={rapida.categorias.includes(c)}
                                      onChange={(e) => setRapida({ ...rapida, categorias: e.target.checked ? [...rapida.categorias, c] : rapida.categorias.filter((x) => x !== c) })}
                                    />
                                    {c}
                                  </label>
                                ))}
                              </div>
                              <div className="mt-2 flex gap-2">
                                <input
                                  type="text"
                                  aria-label="Nova categoria"
                                  placeholder="Nova categoria"
                                  maxLength={40}
                                  value={novaCat}
                                  onChange={(e) => setNovaCat(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key !== "Enter") return;
                                    e.preventDefault();
                                    juntarCategoria();
                                  }}
                                  className={`${campo} min-w-0 flex-1`}
                                />
                                <button
                                  type="button"
                                  onClick={juntarCategoria}
                                  disabled={!novaCat.trim()}
                                  className="h-8 shrink-0 border border-[color:var(--cor-principal)] px-3 text-[12px] font-bold text-[color:var(--cor-principal)] hover:bg-[#f6f7f7] disabled:opacity-50 min-[1500px]:text-sm"
                                >
                                  + Adicionar
                                </button>
                              </div>
                            </div>
                            <div className="space-y-4">
                              <label className="block">
                                <span className={etiqueta}>Data</span>
                                <input
                                  type="datetime-local"
                                  value={new Date(new Date(rapida.data).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
                                  onChange={(e) => e.target.value && setRapida({ ...rapida, data: new Date(e.target.value).toISOString() })}
                                  className={campo}
                                />
                              </label>
                              <div>
                                <span className={etiqueta}>Estado</span>
                                <AdminSelect aria-label="Estado" value={rapida.estado} onChange={(e) => setRapida({ ...rapida, estado: e.target.value as EstadoNoticia })} className={campo}>
                                  {(Object.keys(ESTADO_NOME) as EstadoNoticia[]).map((v) => (
                                    <option key={v} value={v}>
                                      {ESTADO_NOME[v]}
                                    </option>
                                  ))}
                                </AdminSelect>
                              </div>
                            </div>
                            <div className="border-t border-[#ccd0d4] pt-4 md:col-span-3">
                              <label className="block md:w-1/2">
                                <span className={etiqueta}>Resumo (descrição para os motores de busca)</span>
                                <textarea
                                  value={rapida.excerpt}
                                  onChange={(e) => setRapida({ ...rapida, excerpt: e.target.value })}
                                  className="h-20 w-full resize-none border border-[#ccd0d4] p-2 text-[12px] min-[1500px]:text-sm"
                                />
                              </label>
                              <div className="mt-2 flex justify-end gap-2">
                                <button type="button" onClick={gravarRapida} className="h-8 bg-[var(--cor-principal)] px-6 text-[12px] font-bold text-white hover:bg-[var(--cor-escura)] min-[1500px]:text-sm">
                                  Actualizar Notícia
                                </button>
                                <button type="button" onClick={() => setRapida(null)} className="h-8 border border-[#ccd0d4] px-6 text-[12px] font-bold text-[#1d2327] hover:bg-white min-[1500px]:text-sm">
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-3 grid grid-cols-1 justify-items-center gap-3 whitespace-nowrap text-[13px] text-[#50575e] md:grid-cols-[1fr_auto_1fr] md:items-center md:justify-items-start">
        <div className="flex items-center gap-3 max-md:hidden">
          <label className="flex items-center gap-1.5">
            Por página:
            <AdminSelect
              aria-label="Por página"
              value={String(porPagina)}
              onChange={(e) => {
                setPorPagina(Number(e.target.value));
                setPagina(1);
                localStorage.setItem(POR_PAGINA_KEY, e.target.value);
              }}
              className="h-9 border border-[#ccd0d4] bg-white px-1.5 text-[13px] text-[#2c3338] md:h-8 md:text-[12px] min-[1500px]:h-9 min-[1500px]:text-[13px]"
            >
              {POR_PAGINA.map((v) => (
                <option key={v} value={String(v)}>
                  {v === 0 ? "Todas" : v}
                </option>
              ))}
            </AdminSelect>
          </label>
          <span>
            {filtradas.length} {filtradas.length === 1 ? "item" : "itens"}
          </span>
        </div>
        {setas}
        <span className="hidden md:block" />
      </div>

      {seo && (
        <div className="fixed inset-0 bg-navy-900/50 z-[300] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Detalhes de SEO" onClick={() => setSeo(null)}>
          <div className="w-full max-w-md bg-white border border-navy-100 p-[15px]" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-[16px] font-semibold text-[#1d2327]">SEO desta notícia</h3>
            <p className="mt-1 line-clamp-2 text-[13px] text-[#50575e]">{seo.title}</p>
            <ul className="mt-4 divide-y divide-[#e2e4e7] text-[13px]">
              {verificacoes(seo).map((v) => (
                <li key={v.texto} className="flex items-center gap-3 py-2">
                  <span aria-hidden className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ${v.ok ? "bg-[#2E9E4F]" : "bg-[#dba617]"}`}>
                    {v.ok ? "✓" : "!"}
                  </span>
                  {v.texto}
                </li>
              ))}
            </ul>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setSeo(null)} className="border border-[#ccd0d4] bg-white px-4 py-1.5 text-sm font-semibold text-[#50575e] hover:bg-[#f6f7f7]">
                Fechar
              </button>
              <button
                type="button"
                onClick={() => {
                  setAEditar(seo);
                  setSeo(null);
                }}
                className="bg-[var(--cor-principal)] px-4 py-1.5 text-sm font-semibold text-white hover:bg-[var(--cor-escura)]"
              >
                Editar
              </button>
            </div>
          </div>
        </div>
      )}

      {sched && (
        <div className="fixed inset-0 bg-navy-900/50 z-[10000] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Agendar na newsletter" onClick={() => setSched(null)}>
          <div className="w-full max-w-md border border-[#ccd0d4] bg-white" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 border-b border-[#ccd0d4] bg-[#f6f7f7] px-4 py-3">
              <div className="min-w-0">
                <div className="text-[13px] text-[#1d2327]">Agendar na newsletter</div>
                <div className="mt-0.5 line-clamp-2 text-[12px] text-[#50575e]">{sched.item.title}</div>
              </div>
              <button type="button" onClick={() => setSched(null)} aria-label="Fechar" className="shrink-0 text-[#50575e] hover:text-[#1d2327]"><X className="h-4 w-4" /></button>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {sched.slots === null ? (
                <p className="p-4 text-center text-[13px] text-[#50575e]">A carregar os horários...</p>
              ) : sched.slots.length === 0 ? (
                <p className="p-4 text-center text-[13px] text-[#50575e]">Ainda não há envios agendados</p>
              ) : (
                sched.slots.map((x) => (
                  <div key={x.id} className="flex items-center border-b border-[#f0f0f1] hover:bg-[#f6f7f7]">
                    <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pl-4 text-[13px]">
                      <input type="checkbox" checked={agendasMarcadas.includes(x.id)} onChange={(e) => setAgendasMarcadas((m) => (e.target.checked ? [...m, x.id] : m.filter((id) => id !== x.id)))} />
                      <span className="min-w-0 flex-1">{x.name ? <strong>{x.name} · </strong> : null}{new Date(x.at).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Maputo' })}</span>
                      <span className="shrink-0 text-[12px] text-[#50575e]">{x.repeat ? 'Fixo · ' : ''}{x.slugs.length} {x.slugs.length === 1 ? 'notícia' : 'notícias'}</span>
                    </label>
                    <button type="button" onClick={() => eliminarAgenda(x.id)} aria-label="Eliminar horário" title="Eliminar horário" className="mx-2 flex h-8 w-8 shrink-0 items-center justify-center text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))
              )}
            </div>
            {sched.msg && <p className={`border-t border-[#ccd0d4] px-4 py-2 text-[13px] ${sched.err ? 'text-red-700' : 'text-green-800'}`}>{sched.msg}</p>}
            {sched.slots !== null && (
              <div className="flex justify-end border-t border-[#ccd0d4] p-3">
                {sched.slots.length === 0 ? (
                  <button type="button" onClick={() => { setSched(null); onIrNewsletter(); }} className="h-9 bg-[var(--cor-principal)] px-4 text-[13px] text-white hover:bg-[var(--cor-escura)]">Definir horário</button>
                ) : (
                  <button type="button" onClick={guardarAgendas} disabled={sched.slots.every((x) => x.slugs.includes(sched.item.slug) === agendasMarcadas.includes(x.id))} className="h-9 bg-[var(--cor-principal)] px-4 text-[13px] text-white hover:bg-[var(--cor-escura)] disabled:opacity-50">Adicionar à agenda</button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {ask && (
        <div className="fixed inset-0 bg-navy-900/50 z-[10000] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Confirmar">
          <div className="w-full max-w-sm bg-white border border-navy-100 p-[15px]">
            <p className="text-center text-sm text-[#3c434a]">{ask.text}</p>
            <div className="mt-5 flex justify-center gap-2">
              <button type="button" onClick={() => { ask.done(false); setAsk(null); }} className="rounded-[3px] border border-[#ccd0d4] bg-white px-4 py-1.5 text-sm font-semibold text-[#50575e] hover:bg-[#f6f7f7]">Cancelar</button>
              <button type="button" onClick={() => { ask.done(true); setAsk(null); }} className="rounded-[3px] bg-[#d63638] px-5 py-1.5 text-sm font-semibold text-white hover:bg-[#b32d2e]">Sim</button>
            </div>
          </div>
        </div>
      )}

      {aApagar && (
        <div className="fixed inset-0 bg-navy-900/50 z-[300] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Confirmar">
          <div className="w-full max-w-sm bg-white border border-navy-100 p-[15px] text-center">
            <p className="text-sm text-[#3c434a]">
              Apagar de vez {aApagar.length === 1 ? "esta notícia" : `estas ${aApagar.length} notícias`}? Não é possível recuperar
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <button type="button" onClick={() => setAApagar(null)} className="border border-[#ccd0d4] bg-white px-4 py-1.5 text-sm font-semibold text-[#50575e] hover:bg-[#f6f7f7]">
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const slugs = aApagar;
                  setAApagar(null);
                  void executar(() => apagarNoticias(slugs), "Apagado");
                }}
                className="bg-[#d63638] px-5 py-1.5 text-sm font-semibold text-white hover:bg-[#b32d2e]"
              >
                Apagar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
