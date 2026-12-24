"use client";

import { apelidoNome } from "@/lib/admissao";
import EntrarComo from "@/components/gestao/EntrarComo";
import { Fragment, type FormEvent, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Pencil, Trash2, UserPlus, X } from "lucide-react";
import {
  montarCatalogo,
  nomeCadeira,
  anoCadeira,
  listarCadeirasExtras,
  listarCadeirasOverrides,
  type GrupoCadeiras,
  type CadeiraExtra,
  type CadeiraOverride,
} from "@/lib/docencia-cadeiras";
import { CURSOS_DOCENCIA } from "@/lib/docencia";
import Select from "@/components/Select";
import CampoSenha from "@/components/CampoSenha";

type ContaDocente = {
  id: string;
  email: string | null;
  nome: string | null;
  createdAt: string;
};

type CadeiraAtribuidaRow = {
  curso: string;
  cadeira_codigo: string;
};

async function pedir<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Não foi possível completar o pedido.");
  return json as T;
}

/** Escolha de cadeiras do catálogo, no popup de criar e de editar o docente */
function SeletorCadeiras({
  catalogo,
  selecionadas,
  onAlternar,
  cursoFiltro,
  setCursoFiltro,
}: {
  catalogo: GrupoCadeiras[];
  selecionadas: Set<string>;
  onAlternar: (curso: string, codigo: string) => void;
  cursoFiltro: string;
  setCursoFiltro: (v: string) => void;
}) {
  const chave = (curso: string, codigo: string) => `${curso}::${codigo}`;
  const [ano, setAno] = useState("");
  const [semestre, setSemestre] = useState("");

  // Selectores: escolher uma cadeira acrescenta-a à lista das atribuídas
  const grupos = catalogo.filter((g) => cursoFiltro === "todos" || g.curso === cursoFiltro);
  const escolhidas = catalogo.flatMap((g) =>
    g.cadeiras.filter((c) => selecionadas.has(chave(g.curso, c.codigo))).map((c) => ({ ...c, curso: g.curso, cursoNome: g.cursoNome }))
  );

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Select
          aria-label="Curso"
          value={cursoFiltro}
          onChange={(e) => setCursoFiltro(e.target.value)}
          className="esj-field col-span-2"
        >
          <option value="todos">Todos os cursos</option>
          {CURSOS_DOCENCIA.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.titulo}
            </option>
          ))}
        </Select>
        <Select aria-label="Ano" value={ano} onChange={(e) => setAno(e.target.value)} className="esj-field">
          <option value="">Ano</option>
          {[1, 2, 3, 4].map((a) => (
            <option key={a} value={a}>
              {a}º ano
            </option>
          ))}
        </Select>
        <Select aria-label="Semestre" value={semestre} onChange={(e) => setSemestre(e.target.value)} className="esj-field">
          <option value="">Semestre</option>
          {[1, 2].map((n) => (
            <option key={n} value={n}>
              {n}º semestre
            </option>
          ))}
        </Select>
        <Select
          aria-label="Cadeira"
          value=""
          onChange={(e) => {
            const [curso, codigo] = e.target.value.split("::");
            if (codigo) onAlternar(curso, codigo);
          }}
          className="esj-field col-span-2"
        >
          <option value="">Escolher cadeira…</option>
          {grupos.map((g) => (
            <optgroup key={g.curso} label={g.cursoNome}>
              {g.cadeiras
                .filter((c) => !selecionadas.has(chave(g.curso, c.codigo)))
                .filter((c) => (!ano || c.ano === Number(ano)) && (!semestre || c.semestre === Number(semestre)))
                .map((c) => (
                  <option key={c.id} value={chave(g.curso, c.codigo)}>
                    {c.codigo} · {c.nome}
                  </option>
                ))}
            </optgroup>
          ))}
        </Select>
      </div>

      {escolhidas.length > 0 && (
        <ul className="max-h-60 overflow-y-auto border border-navy-100 text-xs">
          {escolhidas.map((c) => (
            <li key={chave(c.curso, c.codigo)} className="flex items-center gap-2 px-2 py-1 whitespace-nowrap odd:bg-white even:bg-cream">
              <span className="font-mono text-[10px] text-navy-900/50">{c.codigo}</span>
              <span className="min-w-0 flex-1 truncate text-navy-900" title={c.nome}>{c.nome}</span>
              <span className="hidden sm:inline text-navy-900/50">{c.cursoNome}</span>
              <button
                type="button"
                onClick={() => onAlternar(c.curso, c.codigo)}
                aria-label={`Retirar ${c.nome}`}
                className="shrink-0 p-1 text-crimson hover:bg-crimson/10"
              >
                <Trash2 size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {selecionadas.size > 0 && (
        <p className="text-[11px] font-semibold text-navy-900/60">
          {selecionadas.size} cadeira{selecionadas.size === 1 ? "" : "s"} selecionada
          {selecionadas.size === 1 ? "" : "s"}.
        </p>
      )}
    </div>
  );
}

export default function ContasDocentes({
  onVerEstudantesCadeira,
}: {
  onVerEstudantesCadeira?: (curso: string, ano: number) => void;
}) {
  const [contas, setContas] = useState<ContaDocente[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [erroConfig, setErroConfig] = useState(false);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [toastErro, setToastErro] = useState(false);
  // Seleção em lote (Checkboxes) — mesmo padrão de ContasAdministradores.
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());

  // Popup da conta de docente: o mesmo para criar e para editar, com as cadeiras.
  const [editando, setEditando] = useState<ContaDocente | null>(null);
  // Só se grava depois de lidas as cadeiras actuais, para nunca as apagar
  const [aLerCadeiras, setALerCadeiras] = useState(false);
  const [modalCriarAberto, setModalCriarAberto] = useState(false);
  const [cadeirasSelCriar, setCadeirasSelCriar] = useState<Set<string>>(new Set());
  const [cursoFiltroCriar, setCursoFiltroCriar] = useState("todos");
  const [cadeirasPorConta, setCadeirasPorConta] = useState<Record<string, CadeiraAtribuidaRow[]>>({});
  // Contas cuja lista de cadeiras (quando > 3) está aberta na coluna da tabela.
  const [cadeirasAbertas, setCadeirasAbertas] = useState<Set<string>>(new Set());
  // Idem para a coluna "Cursos" (quando > 2) — calculada a partir dos
  // cursos das cadeiras já atribuídas, sem tabela própria no Supabase.
  const [cursosAbertos, setCursosAbertos] = useState<Set<string>>(new Set());
  // Cadeiras acrescentadas pela secretaria (tabela cadeiras_adicionais) e
  // correcções ao catálogo estático (tabela cadeiras_overrides) — ambas
  // reflectidas aqui para que o que se atribui a um docente bata certo com
  // o que a página "Cadeiras" mostra (nomes editados, cadeiras escondidas).
  const [extras, setExtras] = useState<CadeiraExtra[]>([]);
  const [overrides, setOverrides] = useState<CadeiraOverride[]>([]);
  const catalogo = useMemo(() => montarCatalogo(extras, overrides), [extras, overrides]);

  const alternarCadeirasAbertas = (contaId: string) => {
    setCadeirasAbertas((prev) => {
      const novo = new Set(prev);
      if (novo.has(contaId)) novo.delete(contaId);
      else novo.add(contaId);
      return novo;
    });
  };

  const alternarCursosAbertos = (contaId: string) => {
    setCursosAbertos((prev) => {
      const novo = new Set(prev);
      if (novo.has(contaId)) novo.delete(contaId);
      else novo.add(contaId);
      return novo;
    });
  };

  /** Cursos leccionados por um docente — os das cadeiras já atribuídas, sem repetir. */
  const cursosDoDocente = (cadeiras: CadeiraAtribuidaRow[]) => {
    const slugs = Array.from(new Set(cadeiras.map((c) => c.curso)));
    return slugs.map((slug) => CURSOS_DOCENCIA.find((c) => c.slug === slug)?.titulo ?? slug);
  };

  /**
   * "Cursos"/"Cadeira(s)" partilhados entre a tabela (desktop) e os cartões
   * (telemóvel) — mesma lógica de colapso (2 visíveis + chevron), só as
   * restantes é que aparecem ao expandir.
   */
  const renderColunaCursos = (docenteId: string, cadeiras: CadeiraAtribuidaRow[]) => {
    const cursos = cursosDoDocente(cadeiras);
    if (cursos.length === 0) {
      return <span className="text-xs text-navy-900/40 italic">Nenhum</span>;
    }
    const aberto = cursosAbertos.has(docenteId);
    const primeiros = cursos.slice(0, 2);
    const renderTag = (nome: string) => (
      <span
        key={nome}
        className="etiqueta botao-card shrink-0 whitespace-nowrap px-2 py-0.5 bg-sky/10 text-sky text-[11px] font-semibold rounded border border-sky/30"
      >
        {nome}
      </span>
    );
    return (
      <div>
        <div className="flex flex-wrap items-center gap-1.5">
          {primeiros.map(renderTag)}
          {cursos.length > 2 && (
            <button
              type="button"
              onClick={() => alternarCursosAbertos(docenteId)}
              title={aberto ? "Fechar lista" : "Ver todos os cursos"}
              className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-bold text-navy-900/60 hover:text-navy-900 transition-colors"
            >
              {aberto ? <ChevronUp size={12} /> : <>+{cursos.length - 2} <ChevronDown size={12} /></>}
            </button>
          )}
        </div>
        {aberto && cursos.length > 2 && (
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {cursos.slice(2).map(renderTag)}
          </div>
        )}
      </div>
    );
  };

  const renderColunaCadeiras = (docenteId: string, cadeiras: CadeiraAtribuidaRow[]) => {
    if (cadeiras.length === 0) {
      return <span className="text-xs text-navy-900/40 italic">Nenhuma atribuída</span>;
    }
    const aberta = cadeirasAbertas.has(docenteId);
    const primeiras = cadeiras.slice(0, 2);
    const renderTag = (cad: CadeiraAtribuidaRow) => {
      const ano = anoCadeira(catalogo, cad.curso, cad.cadeira_codigo);
      return (
        <button
          key={`${cad.curso}::${cad.cadeira_codigo}`}
          type="button"
          title={`${cad.cadeira_codigo} — ver estudantes desta cadeira`}
          onClick={() => ano !== null && onVerEstudantesCadeira?.(cad.curso, ano)}
          disabled={ano === null || !onVerEstudantesCadeira}
          className="etiqueta botao-card shrink-0 whitespace-nowrap px-2 py-0.5 bg-leaf/10 text-leaf text-[11px] font-semibold rounded border border-leaf/30 hover:bg-leaf/20 hover:underline disabled:hover:no-underline disabled:cursor-default transition-colors"
        >
          {nomeCadeira(catalogo, cad.curso, cad.cadeira_codigo)}
        </button>
      );
    };
    return (
      <div>
        <div className="flex flex-wrap items-center gap-1.5">
          {primeiras.map(renderTag)}
          {cadeiras.length > 2 && (
            <button
              type="button"
              onClick={() => alternarCadeirasAbertas(docenteId)}
              title={aberta ? "Fechar lista" : "Ver todas as cadeiras"}
              className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-bold text-navy-900/60 hover:text-navy-900 transition-colors"
            >
              {aberta ? <ChevronUp size={12} /> : <>+{cadeiras.length - 2} <ChevronDown size={12} /></>}
            </button>
          )}
        </div>
        {aberta && cadeiras.length > 2 && (
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {cadeiras.slice(2).map(renderTag)}
          </div>
        )}
      </div>
    );
  };

  useEffect(() => {
    listarCadeirasExtras().then(({ extras }) => setExtras(extras));
    listarCadeirasOverrides().then(({ overrides }) => setOverrides(overrides));
  }, []);

  const carregar = () => {
    setLoading(true);
    setErroConfig(false);
    pedir<{ docentes: ContaDocente[] }>("/api/docencia-contas")
      .then((r) =>
        // Ordem alfabética (A → Z) pelo nome — igual em todas as listas do painel.
        setContas(
          [...r.docentes].sort((a, b) =>
            (a.nome || a.email || "").localeCompare(b.nome || b.email || "", "pt")
          )
        )
      )
      .catch((err) => {
        setContas([]);
        if (String(err.message).includes("serviço")) setErroConfig(true);
        else {
          setToast(err.message);
          setToastErro(true);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(carregar, []);

  // Carrega a lista de cadeiras de cada docente, para mostrar na coluna "Cadeira" da tabela
  useEffect(() => {
    if (!contas || contas.length === 0) return;
    let cancelado = false;
    Promise.all(
      contas.map((c) =>
        pedir<{ cadeiras: CadeiraAtribuidaRow[] }>(
          `/api/docencia-cadeiras?docenteId=${encodeURIComponent(c.id)}`
        )
          .then((r) => [c.id, r.cadeiras] as const)
          .catch(() => [c.id, []] as const)
      )
    ).then((resultados) => {
      if (cancelado) return;
      setCadeirasPorConta(Object.fromEntries(resultados));
    });
    return () => {
      cancelado = true;
    };
  }, [contas]);

  const abrirModalCriar = () => {
    setEditando(null);
    setALerCadeiras(false);
    setNome("");
    setEmail("");
    setPassword("");
    setCadeirasSelCriar(new Set());
    setCursoFiltroCriar("todos");
    setToast(null);
    setModalCriarAberto(true);
  };

  const abrirModalEditar = (conta: ContaDocente) => {
    abrirModalCriar();
    setEditando(conta);
    setNome(conta.nome || "");
    setEmail(conta.email || "");
    setALerCadeiras(true);
    pedir<{ cadeiras: CadeiraAtribuidaRow[] }>(`/api/docencia-cadeiras?docenteId=${encodeURIComponent(conta.id)}`)
      .then((r) => {
        setCadeirasSelCriar(new Set(r.cadeiras.map((c) => `${c.curso}::${c.cadeira_codigo}`)));
        setALerCadeiras(false);
      })
      .catch((err) => {
        setToast(err instanceof Error ? err.message : "Não foi possível carregar as cadeiras.");
        setToastErro(true);
      });
  };

  const alternarCadeiraCriar = (curso: string, codigo: string) => {
    const k = `${curso}::${codigo}`;
    setCadeirasSelCriar((prev) => {
      const novo = new Set(prev);
      if (novo.has(k)) novo.delete(k);
      else novo.add(k);
      return novo;
    });
  };

  const criar = async (e: FormEvent) => {
    e.preventDefault();
    setToast(null);
    setToastErro(false);
    setBusy(true);
    try {
      const r = await pedir<{ actualizado?: boolean; id?: string }>("/api/docencia-contas", {
        method: editando ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editando?.id, nome, email, password }),
      });
      const docenteId = editando?.id || r.id;

      // Já com as cadeiras escolhidas no popup — evita um segundo passo
      // (abrir "Gerir") só para atribuir o que já se sabia à partida.
      if (docenteId && (editando || cadeirasSelCriar.size > 0)) {
        const cadeiras = catalogo.flatMap((grupo) =>
          grupo.cadeiras
            .filter((cad) => cadeirasSelCriar.has(`${grupo.curso}::${cad.codigo}`))
            .map((cad) => ({
              curso: grupo.curso,
              codigo: cad.codigo,
              nome: cad.nome,
              ano: cad.ano,
              semestre: cad.semestre,
            }))
        );
        await pedir("/api/docencia-cadeiras", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ docenteId, docenteEmail: email, cadeiras }),
        });
      }

      setModalCriarAberto(false);
      setToast(
        editando
          ? "Conta de docente actualizada"
          : r.actualizado
          ? "Este correio já tinha conta — foi-lhe atribuído o papel de docente (a palavra-passe existente não foi alterada)."
          : `Conta de docente criada${cadeirasSelCriar.size > 0 ? ` com ${cadeirasSelCriar.size} cadeira${cadeirasSelCriar.size === 1 ? "" : "s"}` : ""}.`
      );
      carregar();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Não foi possível guardar a conta.");
      setToastErro(true);
    } finally {
      setBusy(false);
    }
  };

  const eliminar = async (conta: ContaDocente) => {
    if (!window.confirm(`Eliminar a conta de ${conta.nome || conta.email}?`)) return;
    try {
      await pedir(`/api/docencia-contas?id=${encodeURIComponent(conta.id)}`, {
        method: "DELETE",
      });
      setSelecionados((prev) => {
        const novo = new Set(prev);
        novo.delete(conta.id);
        return novo;
      });
      carregar();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Não foi possível eliminar.");
      setToastErro(true);
    }
  };

  const toggleSelecionar = (id: string) => {
    setSelecionados((prev) => {
      const novo = new Set(prev);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  };

  const todosSelecionados =
    !!contas && contas.length > 0 && contas.every((c) => selecionados.has(c.id));

  const toggleSelecionarTodos = () => {
    if (!contas) return;
    if (todosSelecionados) setSelecionados(new Set());
    else setSelecionados(new Set(contas.map((c) => c.id)));
  };

  const eliminarSelecionados = async () => {
    if (selecionados.size === 0) return;
    if (
      !window.confirm(
        `Eliminar ${selecionados.size} conta${selecionados.size === 1 ? "" : "s"} de docente selecionada${
          selecionados.size === 1 ? "" : "s"
        }?`
      )
    )
      return;
    try {
      await Promise.all(
        Array.from(selecionados).map((id) =>
          pedir(`/api/docencia-contas?id=${encodeURIComponent(id)}`, { method: "DELETE" })
        )
      );
      setSelecionados(new Set());
      carregar();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Não foi possível eliminar as contas selecionadas.");
      setToastErro(true);
    }
  };

  return (
    <>
    <div className="space-y-6">
      {/* Botão oculto para acionamento a partir do cabeçalho do painel */}
      <button id="btn-criar-docente-modal" type="button" onClick={abrirModalCriar} hidden />

      {erroConfig && (
        <div className="border border-amber-300 bg-amber-50 p-5 text-sm text-navy-900/80 leading-relaxed">
          <p className="font-bold text-navy-900">Falta configurar a chave de serviço do Supabase.</p>
          <p className="mt-2">
            Para criar contas de docente é preciso adicionar <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code>{" "}
            às variáveis de ambiente do servidor (não é a mesma chave pública do site). Encontra-se em
            Supabase → Project Settings → API → service_role. Depois de a adicionar (e reiniciar o servidor),
            esta página passa a funcionar.
          </p>
        </div>
      )}

      {toast && !modalCriarAberto && (
        <p className={`text-sm font-semibold ${toastErro ? "text-crimson" : "text-leaf"}`}>{toast}</p>
      )}

      <div className="gestao-list-card">
        {/* Barra do título faz sempre parte da estrutura — ao seleccionar, só o
            lado direito troca para as acções em lote, sem inserir um novo
            bloco que empurre o resto da página. */}
        <div className="gestao-list-header flex items-center justify-between gap-3">
          <p className="text-xs">Contas de docente</p>
          {selecionados.size > 0 ? (
            <div className="flex items-center gap-3 normal-case tracking-normal">
              <span className="text-navy-900/70">{selecionados.size} selecionado{selecionados.size === 1 ? "" : "s"}</span>
              <button
                type="button"
                onClick={() => void eliminarSelecionados()}
                className="inline-flex items-center gap-1 text-crimson hover:text-[#b32d2e] font-bold"
              >
                <Trash2 size={12} /> Eliminar
              </button>
              <button
                type="button"
                onClick={() => setSelecionados(new Set())}
                className="text-navy-900/50 hover:text-navy-900"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <span>{contas?.length ?? 0} conta{contas?.length === 1 ? "" : "s"}</span>
          )}
        </div>
        {loading ? (
          <p className="px-6 py-8 text-sm text-navy-900/55">A carregar…</p>
        ) : !contas || contas.length === 0 ? (
          <p className="px-6 py-8 text-sm text-navy-900/55 italic">
            Ainda não há contas de docente.
          </p>
        ) : (
          <>
          {/* < lg: cartões — 1 coluna em telemóvel, 2 em tablet (md), sem
              scroll horizontal; a tabela completa só aparece a partir de lg. */}
          <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-px bg-navy-100">
            {contas.map((c, idx) => {
              const cadeiras = cadeirasPorConta[c.id];
              const estaSelecionado = selecionados.has(c.id);
              return (
                <div
                  key={c.id}
                  className={`p-3 space-y-2 ${
                    estaSelecionado ? "bg-sky/10" : idx % 2 === 1 ? "bg-slate-100/70" : "bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={estaSelecionado}
                        onChange={() => toggleSelecionar(c.id)}
                        className="mt-1 w-3.5 h-3.5 rounded-[2px] border-navy-300 accent-sky cursor-pointer shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-navy-900">{c.nome || "Sem nome"}</p>
                        <p className="text-navy-900/70 text-sm truncate">{c.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <EntrarComo id={c.id} tamanho={16} />
                      <button
                        type="button"
                        onClick={() => abrirModalEditar(c)}
                        title="Editar conta"
                        aria-label={`Editar ${c.email}`}
                        className="shrink-0 p-2 transition-colors text-navy-900/40 hover:text-sky"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void eliminar(c)}
                        title="Eliminar conta"
                        aria-label={`Eliminar ${c.email}`}
                        className="shrink-0 p-2 text-crimson hover:bg-cream transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-navy-900/40 mb-1">Cursos</p>
                    {cadeiras === undefined ? (
                      <span className="text-xs text-navy-900/40">A carregar…</span>
                    ) : (
                      renderColunaCursos(c.id, cadeiras)
                    )}
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-navy-900/40 mb-1">Cadeira(s)</p>
                    {cadeiras === undefined ? (
                      <span className="text-xs text-navy-900/40">A carregar…</span>
                    ) : (
                      renderColunaCadeiras(c.id, cadeiras)
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden lg:block overflow-x-auto">
            <table className="lista-docentes w-full text-left text-xs border-collapse [&_tr>*:not([colspan])]:!px-[10px] [&_thead_tr>*:nth-child(-n+4)]:w-px [&_thead_tr>*:last-child]:w-px">
              <thead>
                <tr className="bg-cream/70 border-b border-navy-100 text-[13px] font-bold uppercase tracking-wider text-navy-900/70">
                  <th className="px-2 py-2.5 text-center w-8 border-r border-navy-100/60">
                    <input
                      type="checkbox"
                      checked={todosSelecionados}
                      onChange={toggleSelecionarTodos}
                      className="w-3 h-3 rounded-[2px] border-navy-300 accent-sky cursor-pointer"
                    />
                  </th>
                  <th className="px-3 py-2.5 whitespace-nowrap border-r border-navy-100/60">Nome do Docente</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">Email</th>
                  <th className="pl-4 pr-1.5 py-2.5">Cursos</th>
                  <th className="pl-1.5 pr-4 py-2.5">Cadeira(s)</th>
                  <th className="px-4 py-2.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100">
                {contas.map((c, idx) => {
                  const cadeiras = cadeirasPorConta[c.id];
                  const estaSelecionado = selecionados.has(c.id);
                  return (
                    <Fragment key={c.id}>
                      <tr
                        className={`transition-colors ${
                          estaSelecionado
                            ? "bg-sky/10"
                            : idx % 2 === 1
                            ? "bg-slate-100/70 hover:bg-sky/5"
                            : "bg-white hover:bg-sky/5"
                        }`}
                      >
                        <td className="px-2 py-2.5 text-center align-middle border-r border-navy-100/60">
                          <input
                            type="checkbox"
                            checked={estaSelecionado}
                            onChange={() => toggleSelecionar(c.id)}
                            className="w-3 h-3 rounded-[2px] border-navy-300 accent-sky cursor-pointer"
                          />
                        </td>
                        <td
                          className="px-3 py-2.5 w-44 text-navy-900 align-middle border-r border-navy-100/60 truncate max-w-[11rem]"
                          title={c.nome || "Sem nome"}
                        >
                          {c.nome ? apelidoNome(c.nome) : "Sem nome"}
                        </td>
                        <td className="px-3 py-2.5 text-navy-900/70 align-middle whitespace-nowrap">
                          {c.email}
                        </td>
                        <td className="pl-4 pr-1.5 py-2.5 align-middle">
                          {cadeiras === undefined ? (
                            <span className="text-xs text-navy-900/40">A carregar…</span>
                          ) : (
                            renderColunaCursos(c.id, cadeiras)
                          )}
                        </td>
                        <td className="pl-1.5 pr-4 py-2.5 align-middle">
                          {cadeiras === undefined ? (
                            <span className="text-xs text-navy-900/40">A carregar…</span>
                          ) : (
                            renderColunaCadeiras(c.id, cadeiras)
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right align-middle">
                          <div className="inline-flex items-center gap-2">
                            <EntrarComo id={c.id} tamanho={16} />
                            <button
                              type="button"
                              onClick={() => abrirModalEditar(c)}
                              title="Editar conta"
                              aria-label={`Editar ${c.email}`}
                              className="shrink-0 p-2 transition-colors text-navy-900/40 hover:text-sky"
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => void eliminar(c)}
                              title="Eliminar conta"
                              aria-label={`Eliminar ${c.email}`}
                              className="shrink-0 p-2 text-crimson hover:bg-cream transition-colors"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>
    </div>

    {/* MODAL: Criar Nova Conta de Docente — fora do space-y-6 para o
        "fixed inset-0" não herdar margin-top do container e deixar uma
        faixa no topo sem o fundo transparente. */}
    {modalCriarAberto && (
        <div className="fixed inset-0 bg-navy-900/50 z-[180] flex items-center justify-center p-4">
          <div className="bg-white border border-navy-100 w-full max-w-md max-h-[90vh] overflow-y-auto p-[15px] space-y-4 animate-scale-in">
            <div className="flex items-center justify-between border-b border-navy-100 pb-3">
              <h3 className="font-serif font-bold text-navy-900 text-base flex items-center gap-2">
                <UserPlus size={18} className="text-sky" /> {editando ? "Editar Docente" : "Criar Conta de Docente"}
              </h3>
              <button
                type="button"
                onClick={() => setModalCriarAberto(false)}
                className="text-navy-900/50 hover:text-navy-900"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={criar} className="space-y-4">
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-navy-900 mb-1">Nome</label>
                  <input
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Nome completo"
                    className="w-full p-2 bg-cream/40 border border-navy-100 rounded text-xs text-navy-900 focus:outline-none focus:border-sky"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-navy-900 mb-1">Correio *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="docente@esj.ac.mz"
                    className="w-full p-2 bg-cream/40 border border-navy-100 rounded text-xs text-navy-900 focus:outline-none focus:border-sky"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-navy-900 mb-1">{editando ? "Nova palavra-passe (opcional)" : "Palavra-passe *"}</label>
                  <CampoSenha
                    required={!editando}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full p-2 bg-cream/40 border border-navy-100 rounded text-xs text-navy-900 focus:outline-none focus:border-sky"
                  />
                </div>
              </div>

              <div className="border-t border-navy-100 pt-3">
                <p className="text-xs font-bold text-navy-900 mb-2">Cadeiras que lecciona</p>
                <SeletorCadeiras
                  catalogo={catalogo}
                  selecionadas={cadeirasSelCriar}
                  onAlternar={alternarCadeiraCriar}
                  cursoFiltro={cursoFiltroCriar}
                  setCursoFiltro={setCursoFiltroCriar}
                />
              </div>

              {toast && (
                <p className={`text-xs font-semibold ${toastErro ? "text-crimson" : "text-leaf"}`}>{toast}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-navy-100">
                <button
                  type="button"
                  onClick={() => setModalCriarAberto(false)}
                  className="px-3 py-2 border border-navy-100 text-xs font-semibold rounded text-navy-900/70 hover:bg-cream"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busy || aLerCadeiras}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-sky hover:bg-sky/90 text-white text-xs font-bold rounded shadow-sm disabled:opacity-60 transition-colors"
                >
                  <UserPlus size={14} />
                  {busy ? "A gravar…" : editando ? "Guardar" : "Criar Conta"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
