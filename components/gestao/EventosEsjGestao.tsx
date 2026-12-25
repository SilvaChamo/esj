"use client";

import { useEffect, useState } from "react";
import { Clock, MapPin, Pencil, Trash2 } from "lucide-react";
import ImageSelector from "@/components/gestao/ImageSelector";
import SchemaInstall from "@/components/gestao/SchemaInstall";
import {
  actualizarEvento,
  apagarEvento,
  criarEvento,
  eventoCmsError,
  eventoMissingTable,
  formatDataEvento,
  labelTipoEvento,
  partesDataEvento,
  listEventosGestao,
  listInscricoesEvento,
  type InscricaoEvento,
  type EventoDocumento,
  type EventoEsj,
  type EventoEstado,
  type EventoInput,
  type EventoTipo,
  type ProgramaItem,
} from "@/lib/eventos-esj";
import Select from "@/components/Select";

type Modo = "lista" | "form";

const emptyForm = (tipo: EventoTipo): EventoInput => ({
  tipo,
  titulo: "",
  resumo: "",
  descricao: "",
  cartaz_url: "",
  data_inicio: "",
  data_fim: null,
  hora: "",
  local: "",
  convidado: "",
  oradores: "",
  programa: [],
  galeria_urls: [],
  documentos: [],
  inscricao_url: "",
  estado: "proximo",
  publicado: true,
});

export default function EventosEsjGestao({
  tipo,
  onAction,
}: {
  tipo: EventoTipo;
  onAction: (m: string) => void;
}) {
  const [lista, setLista] = useState<EventoEsj[]>([]);
  const [inscricoes, setInscricoes] = useState<InscricaoEvento[] | null>([]);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [modo, setModo] = useState<Modo>("lista");
  const [aba, setAba] = useState<"eventos" | "inscritos">("eventos");
  const [editarId, setEditarId] = useState<string | null>(null);
  const [form, setForm] = useState<EventoInput>(() => emptyForm(tipo));
  const [programaTexto, setProgramaTexto] = useState("");
  const [docsTexto, setDocsTexto] = useState("");
  const [busy, setBusy] = useState(false);
  const [selector, setSelector] = useState<"cartaz" | "galeria" | "doc" | null>(null);

  const carregar = () => {
    setLoading(true);
    listInscricoesEvento(tipo)
      .then(setInscricoes)
      .catch(() => setInscricoes(null));
    listEventosGestao(tipo)
      .then((rows) => {
        setLista(rows);
        setMissing(false);
      })
      .catch((err) => {
        if (eventoMissingTable(err)) setMissing(true);
        setLista([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setModo("lista");
    setEditarId(null);
    setForm(emptyForm(tipo));
    carregar();
  }, [tipo]);

  const abrirNovo = () => {
    setEditarId(null);
    setForm(emptyForm(tipo));
    setProgramaTexto("");
    setDocsTexto("");
    setModo("form");
  };

  const abrirEditar = (e: EventoEsj) => {
    setEditarId(e.id);
    setForm({
      tipo: e.tipo,
      titulo: e.titulo,
      resumo: e.resumo,
      descricao: e.descricao,
      cartaz_url: e.cartaz_url,
      data_inicio: e.data_inicio,
      data_fim: e.data_fim,
      hora: e.hora,
      local: e.local,
      convidado: e.convidado,
      oradores: e.oradores,
      programa: e.programa,
      galeria_urls: e.galeria_urls,
      documentos: e.documentos,
      inscricao_url: e.inscricao_url,
      estado: e.estado,
      publicado: e.publicado,
      slug: e.slug,
    });
    setProgramaTexto(
      e.programa.map((p) => [p.dia, p.hora, p.item].filter(Boolean).join(" | ")).join("\n")
    );
    setDocsTexto(e.documentos.map((d) => `${d.titulo} | ${d.url}`).join("\n"));
    setModo("form");
  };

  const parsePrograma = (texto: string): ProgramaItem[] =>
    texto
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((linha) => {
        const partes = linha.split("|").map((p) => p.trim());
        if (partes.length >= 3) return { dia: partes[0], hora: partes[1], item: partes.slice(2).join(" | ") };
        if (partes.length === 2) return { hora: partes[0], item: partes[1] };
        return { item: partes[0] };
      });

  const parseDocs = (texto: string): EventoDocumento[] =>
    texto
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((linha) => {
        const [titulo, url] = linha.split("|").map((p) => p.trim());
        return { titulo: titulo || "Documento", url: url || titulo };
      })
      .filter((d) => d.url);

  const guardar = async () => {
    setBusy(true);
    try {
      const payload: EventoInput = {
        ...form,
        tipo,
        programa: parsePrograma(programaTexto),
        documentos: parseDocs(docsTexto),
      };
      if (editarId) {
        await actualizarEvento(editarId, payload);
        onAction("Evento actualizado.");
      } else {
        await criarEvento(payload);
        onAction("Evento criado.");
      }
      setModo("lista");
      carregar();
    } catch (err) {
      if (eventoMissingTable(err)) setMissing(true);
      onAction(eventoCmsError(err));
    } finally {
      setBusy(false);
    }
  };

  const eliminar = async (e: EventoEsj) => {
    if (!window.confirm(`Eliminar «${e.titulo}»?`)) return;
    try {
      await apagarEvento(e.id);
      onAction("Evento eliminado.");
      carregar();
    } catch (err) {
      onAction(eventoCmsError(err));
    }
  };

  if (modo === "form") {
    return (
      <div className="space-y-6">
        <button
          type="button"
          id="eventos-esj-adicionar"
          hidden
          onClick={abrirNovo}
        />
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h2 className="font-serif text-lg lg:text-xl font-bold text-navy-900">
            {editarId ? "Editar evento" : `Novo — ${labelTipoEvento(tipo)}`}
          </h2>
          <button
            type="button"
            onClick={() => setModo("lista")}
            className="text-sm text-sky font-semibold hover:underline"
          >
            ← Voltar à lista
          </button>
        </div>

        <div className="bg-white border border-navy-100 p-6 space-y-4">
          <label className="block">
            <span className="text-xs font-bold text-navy-900/70">Título</span>
            <input
              className="mt-1 w-full border border-navy-100 px-3 py-2 text-sm"
              value={form.titulo}
              onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-navy-900/70">Resumo (card)</span>
            <textarea
              className="mt-1 w-full border border-navy-100 px-3 py-2 text-sm min-h-[72px]"
              value={form.resumo}
              onChange={(e) => setForm((f) => ({ ...f, resumo: e.target.value }))}
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-navy-900/70">Descrição</span>
            <textarea
              className="mt-1 w-full border border-navy-100 px-3 py-2 text-sm min-h-[120px]"
              value={form.descricao}
              onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))}
            />
          </label>

          <div>
            <span className="text-xs font-bold text-navy-900/70">Cartaz A4 (obrigatório)</span>
            <div className="mt-2 flex items-start gap-4">
              {form.cartaz_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.cartaz_url} alt="" className="h-40 w-auto border border-navy-100 object-contain bg-cream" />
              ) : (
                <div className="h-40 w-28 border border-dashed border-navy-200 bg-cream" />
              )}
              <button
                type="button"
                onClick={() => setSelector("cartaz")}
                className="text-sm font-semibold text-sky hover:underline"
              >
                {form.cartaz_url ? "Trocar cartaz" : "Carregar cartaz"}
              </button>
            </div>
            <p className="mt-2 text-[11px] text-navy-900/50">
              Use o mesmo ficheiro A4 publicado no Facebook — sem redesenhar.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-bold text-navy-900/70">Data início</span>
              <input
                type="date"
                className="mt-1 w-full border border-navy-100 px-3 py-2 text-sm"
                value={form.data_inicio}
                onChange={(e) => setForm((f) => ({ ...f, data_inicio: e.target.value }))}
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-navy-900/70">Data fim (opcional)</span>
              <input
                type="date"
                className="mt-1 w-full border border-navy-100 px-3 py-2 text-sm"
                value={form.data_fim || ""}
                onChange={(e) => setForm((f) => ({ ...f, data_fim: e.target.value || null }))}
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-navy-900/70">Hora</span>
              <input
                className="mt-1 w-full border border-navy-100 px-3 py-2 text-sm"
                placeholder="14h00"
                value={form.hora}
                onChange={(e) => setForm((f) => ({ ...f, hora: e.target.value }))}
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-navy-900/70">Local</span>
              <input
                className="mt-1 w-full border border-navy-100 px-3 py-2 text-sm"
                value={form.local}
                onChange={(e) => setForm((f) => ({ ...f, local: e.target.value }))}
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-bold text-navy-900/70">Convidado</span>
            <input
              className="mt-1 w-full border border-navy-100 px-3 py-2 text-sm"
              value={form.convidado}
              onChange={(e) => setForm((f) => ({ ...f, convidado: e.target.value }))}
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-navy-900/70">Oradores</span>
            <textarea
              className="mt-1 w-full border border-navy-100 px-3 py-2 text-sm min-h-[72px]"
              value={form.oradores}
              onChange={(e) => setForm((f) => ({ ...f, oradores: e.target.value }))}
            />
          </label>

          <label className="block">
            <span className="text-xs font-bold text-navy-900/70">
              Programa (uma linha: hora | item — ou dia | hora | item)
            </span>
            <textarea
              className="mt-1 w-full border border-navy-100 px-3 py-2 text-sm min-h-[100px] font-mono"
              value={programaTexto}
              onChange={(e) => setProgramaTexto(e.target.value)}
              placeholder={"14h00 | Abertura\n14h30 | Conferência"}
            />
          </label>

          <div>
            <span className="text-xs font-bold text-navy-900/70">Fotos da galeria do evento</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {(form.galeria_urls || []).map((url) => (
                <button
                  key={url}
                  type="button"
                  title="Remover"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      galeria_urls: (f.galeria_urls || []).filter((u) => u !== url),
                    }))
                  }
                  className="relative h-16 w-16 border border-navy-100 overflow-hidden"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelector("galeria")}
                className="h-16 px-3 border border-dashed border-navy-200 text-xs font-semibold text-sky"
              >
                + Fotos
              </button>
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-bold text-navy-900/70">
              Documentos (uma linha: título | url)
            </span>
            <textarea
              className="mt-1 w-full border border-navy-100 px-3 py-2 text-sm min-h-[72px] font-mono"
              value={docsTexto}
              onChange={(e) => setDocsTexto(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setSelector("doc")}
              className="mt-2 text-xs font-semibold text-sky hover:underline"
            >
              Anexar ficheiro da biblioteca/documentos
            </button>
          </label>

          <label className="block">
            <span className="text-xs font-bold text-navy-900/70">URL de inscrição (opcional)</span>
            <input
              className="mt-1 w-full border border-navy-100 px-3 py-2 text-sm"
              value={form.inscricao_url}
              onChange={(e) => setForm((f) => ({ ...f, inscricao_url: e.target.value }))}
            />
          </label>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-bold text-navy-900/70">Estado</span>
              <Select
                className="mt-1 w-full border border-navy-100 px-3 py-2 text-sm"
                value={form.estado}
                onChange={(e) =>
                  setForm((f) => ({ ...f, estado: e.target.value as EventoEstado }))
                }
              >
                <option value="proximo">Próximo</option>
                <option value="realizado">Realizado</option>
              </Select>
            </label>
            <label className="flex items-end gap-2 pb-2">
              <input
                type="checkbox"
                checked={form.publicado !== false}
                onChange={(e) => setForm((f) => ({ ...f, publicado: e.target.checked }))}
              />
              <span className="text-sm text-navy-900">Publicado no site</span>
            </label>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void guardar()}
            className="bg-leaf hover:bg-crimson disabled:opacity-60 text-white font-semibold text-xs tracking-wide px-6 py-3.5 transition-colors"
          >
            {busy ? "A GUARDAR…" : "Guardar evento"}
          </button>
        </div>

        {selector && (
          <ImageSelector
            titulo={
              selector === "cartaz"
                ? "Cartaz A4 do evento"
                : selector === "galeria"
                  ? "Fotos do evento"
                  : "Documento do evento"
            }
            initialTab="upload"
            pasta={selector === "doc" ? "documentos" : "eventos"}
            accept={selector === "doc" ? undefined : "image/*"}
            multiple={selector === "galeria"}
            onClose={() => setSelector(null)}
            onSelect={(url) => {
              if (selector === "cartaz") setForm((f) => ({ ...f, cartaz_url: url }));
              if (selector === "doc") {
                setDocsTexto((t) => `${t ? `${t}\n` : ""}Documento | ${url}`);
              }
              setSelector(null);
            }}
            onSelectMany={(urls) => {
              if (selector === "galeria") {
                setForm((f) => ({
                  ...f,
                  galeria_urls: [...new Set([...(f.galeria_urls || []), ...urls])],
                }));
              }
              setSelector(null);
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button type="button" id="eventos-esj-adicionar" hidden onClick={abrirNovo} />
      {missing && <SchemaInstall />}

      {/* Cada separador abre para o seu cartão, como nas propinas */}
      <div>
      <div className="flex items-end">
        <div className="esj-separadores flex" role="tablist">
          {(["eventos", "inscritos"] as const).map((a) => (
            <button
              key={a}
              type="button"
              role="tab"
              aria-selected={aba === a}
              onClick={() => setAba(a)}
              className={`esj-separador !mb-0 !border !border-b ${aba === a ? "esj-separador-activo !border-navy-100 !bg-white !border-b-white" : "!border-transparent !border-b-navy-100"}`}
            >
              {a === "eventos" ? "Eventos" : "Inscritos"}
            </button>
          ))}
        </div>
        <div className="flex flex-1 justify-end border-b border-navy-100 pb-2">
          <button type="button" onClick={abrirNovo} className="!h-[30px] !min-h-0 px-3 bg-white border border-[#2271b1] text-[#2271b1] text-xs font-semibold hover:bg-[#f6f7f7] whitespace-nowrap">
            Adicionar evento
          </button>
        </div>
      </div>
      <div className="border border-t-0 border-navy-100 bg-white p-[20px]">

      {aba === "inscritos" ? null : loading ? (
        <p className="text-sm text-navy-900/50">A carregar…</p>
      ) : lista.length === 0 ? (
        <div className="bg-white border border-navy-100 px-6 py-12 text-center text-sm text-navy-900/55">
          Ainda sem eventos deste tipo. Clique em «Adicionar evento» e carregue o cartaz A4.
        </div>
      ) : (
        <div className="space-y-4">
          {lista.map((e) => {
            const data = partesDataEvento(e.data_inicio);
            return (
              <article key={e.id} className="bg-white border border-navy-100 p-4 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-6 hover:border-sky transition">
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 sm:flex sm:gap-5 min-w-0 flex-1">
                  <div className="shrink-0 w-20 h-20 sm:w-24 sm:h-24 bg-navy-900 text-white flex flex-col items-center justify-center text-center">
                    <span className="text-xs sm:text-sm font-bold text-sky-300">DATA</span>
                    <span className="text-2xl sm:text-3xl font-serif font-bold leading-tight">{data.dia}</span>
                    <span className="text-xs text-white/70">{data.mes}</span>
                  </div>
                  <div className="contents sm:block sm:min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className="text-[10px] font-bold text-navy-900 bg-navy-50 border border-navy-100 px-2 py-0.5 uppercase tracking-wider">{labelTipoEvento(e.tipo)}</span>
                      <span className="text-[10px] font-bold text-leaf bg-leaf/10 px-2 py-0.5 uppercase tracking-wider">{e.estado}</span>
                      {!e.publicado && <span className="text-[10px] font-bold text-white bg-navy-900/80 px-2 py-0.5 tracking-wider">RASCUNHO</span>}
                    </div>
                    <h3 className="col-span-2 font-serif text-sm sm:text-lg font-bold text-navy-900 leading-snug">{e.titulo}</h3>
                    <div className="col-span-2 flex flex-wrap items-center gap-4 text-xs text-navy-900/60 sm:mt-2">
                      {e.hora && <span className="flex items-center gap-1"><Clock size={14} className="text-sky" /> {e.hora}</span>}
                      {e.local && <span className="flex items-center gap-1"><MapPin size={14} className="text-sky" /> {e.local}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-navy-100 justify-end">
                  <button type="button" onClick={() => abrirEditar(e)} className="h-9 px-4 whitespace-nowrap text-xs font-bold text-navy-900 bg-cream border border-navy-100 uppercase tracking-wider inline-flex items-center gap-1.5">
                    <Pencil size={14} /> Editar
                  </button>
                  <button type="button" onClick={() => void eliminar(e)} className="h-9 w-9 shrink-0 inline-flex items-center justify-center border border-navy-100 text-crimson hover:bg-crimson/10" aria-label={`Eliminar ${e.titulo}`}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {aba === "eventos" ? null : !inscricoes?.length ? (
        <div className="bg-white border border-navy-100 px-6 py-8 text-center text-sm text-navy-900/55">
          {inscricoes ? "Ainda sem inscrições" : "Não foi possível ler as inscrições"}
        </div>
      ) : (
        <div className="overflow-x-auto bg-white border border-navy-100">
          <table className="pauta-tabela w-full text-left text-xs">
            <thead>
              <tr className="bg-cream border-b border-navy-100 text-navy-900">
                {["Data", "Evento", "Nome", "E-mail", "Contacto", "Categoria", "Modalidade"].map((t) => (
                  <th key={t} className="px-3 py-2.5 text-sm font-bold">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {inscricoes.map((i) => (
                <tr key={i.id} className="odd:bg-white even:bg-cream border-b border-navy-100">
                  {[
                    new Date(i.created_at).toLocaleDateString("pt-PT"),
                    i.evento,
                    i.nome,
                    i.email,
                    i.telefone,
                    i.categoria,
                    i.modalidade,
                  ].map((v, n) => (
                    <td key={n} className="px-3 py-2.5">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </div>
      </div>
    </div>
  );
}
