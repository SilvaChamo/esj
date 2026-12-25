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
import { getCurriculoPorCurso } from "@/lib/curriculo";
import { repartirTurmas } from "@/lib/turma";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import Select from "@/components/Select";
import CampoSenha from "@/components/CampoSenha";

type ContaDocente = {
  id: string;
  email: string | null;
  nome: string | null;
  createdAt: string;
};

// Nas listas o curso vai abreviado, para a coluna ficar estreita
const ABREVIATURA: Record<string, string> = {
  jornalismo: "JJ",
  "publicidade-e-marketing": "PM",
  "relacoes-publicas": "RP",
  "biblioteconomia-e-documentacao": "BD",
};

type CadeiraAtribuidaRow = {
  curso: string;
  cadeira_codigo: string;
  turma?: string | null;
};

async function pedir<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init).catch(() => {
    throw new Error("Sem ligação ao servidor, nada foi guardado. Tente de novo");
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(json.error || `Não foi possível completar o pedido (erro ${res.status})`), { precisaDocente: json.precisaDocente as boolean | undefined });
  return json as T;
}

/** Escolha de cadeiras do catálogo, no popup de criar e de editar o docente */
function SeletorCadeiras({
  catalogo,
  selecionadas,
  onAlternar,
  cursoFiltro,
  setCursoFiltro,
  turmas,
  turmaDe,
  onTurma,
}: {
  catalogo: GrupoCadeiras[];
  selecionadas: Set<string>;
  onAlternar: (curso: string, codigo: string) => void;
  cursoFiltro: string;
  setCursoFiltro: (v: string) => void;
  turmas: string[];
  turmaDe: Record<string, string>;
  onTurma: (chave: string, turma: string) => void;
}) {
  const chave = (curso: string, codigo: string) => `${curso}::${codigo}`;
  const [ano, setAno] = useState("");
  const [semestre, setSemestre] = useState("");
  // A turma escolhida passa para todas as cadeiras da lista e para a próxima
  const [turma, setTurma] = useState("");

  // Selectores: escolher uma cadeira acrescenta-a à lista das atribuídas
  const grupos = catalogo.filter((g) => cursoFiltro === "todos" || g.curso === cursoFiltro);
  const escolhidas = catalogo.flatMap((g) =>
    g.cadeiras.filter((c) => selecionadas.has(chave(g.curso, c.codigo))).map((c) => ({ ...c, curso: g.curso, cursoNome: g.cursoNome }))
  );

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-10 gap-3">
        <Select
          aria-label="Curso"
          value={cursoFiltro}
          onChange={(e) => setCursoFiltro(e.target.value)}
          className="esj-field sm:col-span-7"
        >
          <option value="todos">Todos os cursos</option>
          {CURSOS_DOCENCIA.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.titulo}
            </option>
          ))}
        </Select>
        <Select aria-label="Ano" value={ano} onChange={(e) => setAno(e.target.value)} className="esj-field sm:col-span-3">
          <option value="">Ano</option>
          {[1, 2, 3, 4].map((a) => (
            <option key={a} value={a}>
              {a}º ano
            </option>
          ))}
        </Select>
        <Select
          aria-label="Turma"
          value={turma}
          onChange={(e) => {
            const t = e.target.value;
            setTurma(t);
            for (const c of escolhidas) {
              onTurma(chave(c.curso, c.codigo), t);
            }
          }}
          className="esj-field sm:col-span-5"
        >
          <option value="">Todas as turmas</option>
          {turmas.map((t) => (
            <option key={t} value={t}>
              Turma {t}
            </option>
          ))}
        </Select>
        <Select aria-label="Semestre" value={semestre} onChange={(e) => setSemestre(e.target.value)} className="esj-field sm:col-span-5">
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
            if (!codigo) return;
            onTurma(e.target.value, turma);
            onAlternar(curso, codigo);
          }}
          className="esj-field sm:col-span-10"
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
              <span className="shrink-0 font-semibold text-navy-900/70">
                {turmaDe[chave(c.curso, c.codigo)] ? `Turma ${turmaDe[chave(c.curso, c.codigo)]}` : "Todas as turmas"}
              </span>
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
  const [turmaDe, setTurmaDe] = useState<Record<string, string>>({});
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
    return slugs.map((slug) => ABREVIATURA[slug] ?? slug);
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
        title={CURSOS_DOCENCIA.find((c) => ABREVIATURA[c.slug] === nome)?.titulo}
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
    const primeiras = cadeiras.slice(0, 1);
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
        <div className="flex items-center gap-1.5">
          {primeiras.map(renderTag)}
          {cadeiras.length > 1 && (
            <button
              type="button"
              onClick={() => alternarCadeirasAbertas(docenteId)}
              title={aberta ? "Fechar lista" : "Ver todas as cadeiras"}
              className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-bold text-navy-900/60 hover:text-navy-900 transition-colors"
            >
              {aberta ? <ChevronUp size={12} /> : <>+{cadeiras.length - 1} <ChevronDown size={12} /></>}
            </button>
          )}
        </div>
        {aberta && cadeiras.length > 1 && (
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {cadeiras.slice(1).map(renderTag)}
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
    setTurmaDe({});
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
        setTurmaDe(Object.fromEntries(r.cadeiras.map((c) => [`${c.curso}::${c.cadeira_codigo}`, c.turma ?? ""])));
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
    let criada = "";
    try {
      const r = await pedir<{ actualizado?: boolean; id?: string }>("/api/docencia-contas", {
        method: editando ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editando?.id, nome, email, password }),
      });
      const docenteId = editando?.id || r.id;
      // Sem identificador não há conta: não dar por criada
      if (!docenteId) throw new Error("A conta não foi criada: o servidor não confirmou. Tente de novo");
      if (!editando) criada = docenteId;

      // Já com as cadeiras escolhidas no popup — evita um segundo passo
      // (abrir "Gerir") só para atribuir o que já se sabia à partida.
      if (editando || cadeirasSelCriar.size > 0) {
        const cadeiras = catalogo.flatMap((grupo) =>
          grupo.cadeiras
            .filter((cad) => cadeirasSelCriar.has(`${grupo.curso}::${cad.codigo}`))
            .map((cad) => ({
              curso: grupo.curso,
              codigo: cad.codigo,
              nome: cad.nome,
              ano: cad.ano,
              semestre: cad.semestre,
              turma: turmaDe[`${grupo.curso}::${cad.codigo}`] || null,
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
      const razao = err instanceof Error ? err.message : "Não foi possível guardar a conta";
      if (criada) {
        // A conta já existe: o popup passa a editar, para não a criar outra vez
        setEditando({ id: criada, email, nome, createdAt: "" });
        setPassword("");
        setToast(`A conta foi criada, mas as cadeiras não ficaram atribuídas: ${razao}`);
        carregar();
      } else {
        setToast(razao);
      }
      setToastErro(true);
    } finally {
      setBusy(false);
    }
  };

  // Eliminar pede confirmação; com cadeiras ou notas, escolhe-se primeiro quem fica com elas
  const [passar, setPassar] = useState<{ alvos: ContaDocente[]; precisa: boolean; curso: string; para: string } | null>(null);

  const abrirEliminar = (alvos: ContaDocente[]) =>
    setPassar({
      alvos,
      precisa: alvos.some((c) => (cadeirasPorConta[c.id]?.length ?? 0) > 0),
      curso: alvos.flatMap((c) => cadeirasPorConta[c.id] ?? [])[0]?.curso ?? CURSOS_DOCENCIA[0].slug,
      para: "",
    });

  const confirmarEliminar = async () => {
    if (!passar || (passar.precisa && !passar.para)) return;
    const { alvos, para } = passar;
    setBusy(true);
    let feitas = 0;
    try {
      // Uma de cada vez: as cadeiras de várias contas vão para o mesmo docente
      for (const conta of alvos) {
        await pedir(`/api/docencia-contas?id=${encodeURIComponent(conta.id)}${para ? `&para=${encodeURIComponent(para)}` : ""}`, {
          method: "DELETE",
        });
        feitas++;
        setSelecionados((prev) => {
          const novo = new Set(prev);
          novo.delete(conta.id);
          return novo;
        });
      }
      setPassar(null);
      carregar();
    } catch (err) {
      if (feitas) carregar();
      // Sem cadeiras mas com notas: só o servidor sabe
      if (err instanceof Error && (err as Error & { precisaDocente?: boolean }).precisaDocente) {
        setPassar({ ...passar, alvos: alvos.slice(feitas), precisa: true, para: "" });
        return;
      }
      setPassar(null);
      setToast(err instanceof Error ? err.message : "Não foi possível eliminar.");
      setToastErro(true);
    } finally {
      setBusy(false);
    }
  };

  // Turmas que há em cada curso e ano, para dizer em quais cada docente dá aulas
  const [turmasDe, setTurmasDe] = useState<Record<string, Record<string, string>>>({});
  useEffect(() => {
    // shortcut: o Supabase devolve no máximo 1000 linhas; paginar quando houver mais estudantes
    createBrowserSupabase()
      .from("turma_estudantes")
      .select("curso, regime, ano, turma")
      .order("nome")
      .then(({ data }) => {
        const grupos = new Map<string, { curso: string; regime: string; ano: number; turma: string | null }[]>();
        for (const r of data ?? []) {
          const k = `${r.curso}|${r.regime}|${r.ano}`;
          grupos.set(k, [...(grupos.get(k) ?? []), r]);
        }
        const res: Record<string, Record<string, string[]>> = {};
        for (const lista of grupos.values()) {
          const { curso, regime, ano } = lista[0];
          for (const letra of new Set(repartirTurmas(lista.map((r) => r.turma)))) {
            const doAno = (res[`${curso}|${ano}`] ??= {});
            (doAno[`${ano}${letra}`] ??= []).push(regime === "diurno" ? "Laboral" : "Pós-laboral");
          }
        }
        setTurmasDe(
          Object.fromEntries(
            Object.entries(res).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([t, regimes]) => [t, regimes.sort().join(", ")]))])
          )
        );
      });
  }, []);

  const renderColunaTurmas = (cadeiras: CadeiraAtribuidaRow[]) => {
    const turmas = new Map<string, string>();
    for (const c of cadeiras) {
      const ano = anoCadeira(catalogo, c.curso, c.cadeira_codigo);
      const doAno = turmasDe[`${c.curso}|${ano}`] ?? {};
      if (c.turma) turmas.set(`${ano}${c.turma}`, doAno[`${ano}${c.turma}`] ?? "");
      else for (const [t, regimes] of Object.entries(doAno)) turmas.set(t, regimes);
    }
    if (!turmas.size) return <span className="text-xs text-navy-900/40 italic">Nenhuma</span>;
    // Só a turma («T: A, B»); o ano e o regime ficam na dica
    const chaves = Array.from(turmas.keys()).sort();
    const letras = Array.from(new Set(chaves.map((t) => t.slice(-1)))).sort();
    return (
      <span className="whitespace-nowrap text-[11px] font-semibold text-navy-900/70">
        T: {letras.map((l, i) => (
          <span key={l} title={chaves.filter((t) => t.endsWith(l)).map((t) => `${t.slice(0, -1)}º ano: ${turmas.get(t) || "sem estudantes"}`).join(" · ")}>
            {i ? ", " : ""}{l}
          </span>
        ))}
      </span>
    );
  };

  // Docentes do plano de estudos que ainda não têm conta
  const semConta = useMemo(() => {
    if (!contas || contas.some((c) => !cadeirasPorConta[c.id])) return [];
    const limpo = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    const temConta = (nome: string) => {
      const [primeiro, ...resto] = limpo(nome).split(/\s+/);
      const apelido = resto[resto.length - 1] ?? primeiro;
      return contas.some((c) => {
        const n = limpo(c.nome || "");
        return n === limpo(nome) || (n.split(/\s+/)[0] === primeiro && limpo(c.email || "").split("@")[0].includes(apelido));
      });
    };
    const atribuidas = new Set(Object.values(cadeirasPorConta).flat().map((c) => `${c.curso}::${c.cadeira_codigo}`));
    const lista = new Map<string, CadeiraAtribuidaRow[]>();
    for (const { slug } of CURSOS_DOCENCIA) {
      for (const cad of getCurriculoPorCurso(slug, "diurno")) {
        const nome = cad.docente.replace(/^(Prof|Profa|Dr|Dra|Eng)\.?\s+/i, "");
        if (!nome || temConta(nome)) continue;
        const minhas = lista.get(nome) ?? [];
        lista.set(nome, minhas);
        const actual = catalogo.find((g) => g.curso === slug)?.cadeiras.find((c) => c.codigoBase === cad.codigo);
        if (actual && !atribuidas.has(`${slug}::${actual.codigo}`)) minhas.push({ curso: slug, cadeira_codigo: actual.codigo });
      }
    }
    return Array.from(lista, ([nome, cadeiras]) => ({ nome, cadeiras })).sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  }, [contas, cadeirasPorConta, catalogo]);

  const criarContaDe = (d: { nome: string; cadeiras: CadeiraAtribuidaRow[] }) => {
    abrirModalCriar();
    setNome(d.nome);
    setCadeirasSelCriar(new Set(d.cadeiras.map((c) => `${c.curso}::${c.cadeira_codigo}`)));
  };

  const botaoCriarConta = (d: { nome: string; cadeiras: CadeiraAtribuidaRow[] }) => (
    <button
      type="button"
      onClick={() => criarContaDe(d)}
      aria-label={`Criar conta de ${d.nome}`}
      className="shrink-0 inline-flex items-center gap-1 whitespace-nowrap p-1 text-sky font-bold text-xs"
    >
      <UserPlus size={14} /> Criar conta
    </button>
  );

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
                onClick={() => abrirEliminar((contas ?? []).filter((c) => selecionados.has(c.id)))}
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
        {/* A tabela só aparece com as cadeiras já lidas: antes disso encolhia segundos depois de abrir */}
        {loading || contas?.some((c) => !cadeirasPorConta[c.id]) ? (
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
                        onClick={() => abrirEliminar([c])}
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
                      <span className="whitespace-nowrap text-xs text-navy-900/40">A carregar…</span>
                    ) : (
                      renderColunaCursos(c.id, cadeiras)
                    )}
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-navy-900/40 mb-1">Turmas</p>
                    {renderColunaTurmas(cadeiras ?? [])}
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-navy-900/40 mb-1">Cadeira(s)</p>
                    {cadeiras === undefined ? (
                      <span className="whitespace-nowrap text-xs text-navy-900/40">A carregar…</span>
                    ) : (
                      renderColunaCadeiras(c.id, cadeiras)
                    )}
                  </div>
                </div>
              );
            })}
            {semConta.map((d, idx) => (
              <div key={d.nome} className={`p-3 space-y-2 ${(contas.length + idx) % 2 === 1 ? "bg-slate-100/70" : "bg-white"}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-navy-900">{d.nome}</p>
                    <p className="text-navy-900/45 text-sm italic">Sem conta</p>
                  </div>
                  {botaoCriarConta(d)}
                </div>
                <div>{renderColunaCursos(`sem:${d.nome}`, d.cadeiras)}</div>
                <div>{renderColunaTurmas(d.cadeiras)}</div>
                <div>{renderColunaCadeiras(`sem:${d.nome}`, d.cadeiras)}</div>
              </div>
            ))}
          </div>

          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse [&_tr>*:not([colspan])]:!px-[10px] [&_tr>*:nth-child(6):not([colspan])]:!pr-[15px] [&_tr>*:nth-child(4)]:text-center [&_tbody_tr>*:nth-child(4)_div]:justify-center [&_thead_tr>*:not(:nth-child(3))]:w-px">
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
                  <th className="px-3 py-2.5 w-full whitespace-nowrap">Email</th>
                  <th className="pl-4 pr-1.5 py-2.5">Cursos</th>
                  <th className="px-3 py-2.5">Turmas</th>
                  <th className="pl-1.5 pr-4 py-2.5">Cadeira(s)</th>
                  <th className="px-4 py-2.5 text-right">Acções</th>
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
                        <td className="px-2 py-1 text-center align-middle border-r border-navy-100/60">
                          <input
                            type="checkbox"
                            checked={estaSelecionado}
                            onChange={() => toggleSelecionar(c.id)}
                            className="w-3 h-3 rounded-[2px] border-navy-300 accent-sky cursor-pointer"
                          />
                        </td>
                        <td
                          className="px-3 py-1 whitespace-nowrap text-navy-900 align-middle border-r border-navy-100/60"
                          title={c.nome || "Sem nome"}
                        >
                          {c.nome ? apelidoNome(c.nome) : "Sem nome"}
                        </td>
                        <td className="px-3 py-1 text-navy-900/70 align-middle whitespace-nowrap">
                          {c.email}
                        </td>
                        <td className="pl-4 pr-1.5 py-1 align-middle">
                          {cadeiras === undefined ? (
                            <span className="whitespace-nowrap text-xs text-navy-900/40">A carregar…</span>
                          ) : (
                            renderColunaCursos(c.id, cadeiras)
                          )}
                        </td>
                        <td className="px-3 py-1 align-middle">{renderColunaTurmas(cadeiras ?? [])}</td>
                        <td className="pl-1.5 pr-4 py-1 align-middle">
                          {cadeiras === undefined ? (
                            <span className="whitespace-nowrap text-xs text-navy-900/40">A carregar…</span>
                          ) : (
                            renderColunaCadeiras(c.id, cadeiras)
                          )}
                        </td>
                        <td className="px-4 py-1 text-right align-middle">
                          <div className="inline-flex items-center gap-2">
                            <EntrarComo id={c.id} tamanho={16} />
                            <button
                              type="button"
                              onClick={() => abrirModalEditar(c)}
                              title="Editar conta"
                              aria-label={`Editar ${c.email}`}
                              className="shrink-0 p-1 transition-colors text-navy-900/40 hover:text-sky"
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => abrirEliminar([c])}
                              title="Eliminar conta"
                              aria-label={`Eliminar ${c.email}`}
                              className="shrink-0 p-1 text-crimson hover:bg-cream transition-colors"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    </Fragment>
                  );
                })}
                {semConta.map((d, idx) => (
                  <tr key={d.nome} className={(contas.length + idx) % 2 === 1 ? "bg-slate-100/70" : "bg-white"}>
                    <td className="px-2 py-1 border-r border-navy-100/60" />
                    <td className="px-3 py-1 whitespace-nowrap text-navy-900 align-middle border-r border-navy-100/60" title={d.nome}>
                      {apelidoNome(d.nome)}
                    </td>
                    <td className="px-3 py-1 text-navy-900/45 italic align-middle whitespace-nowrap">Sem conta</td>
                    <td className="pl-4 pr-1.5 py-1 align-middle">{renderColunaCursos(`sem:${d.nome}`, d.cadeiras)}</td>
                    <td className="px-3 py-1 align-middle">{renderColunaTurmas(d.cadeiras)}</td>
                    <td className="pl-1.5 pr-4 py-1 align-middle">{renderColunaCadeiras(`sem:${d.nome}`, d.cadeiras)}</td>
                    <td className="px-4 py-1 text-right align-middle">{botaoCriarConta(d)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>
    </div>

    {passar && (
      <div className="fixed inset-0 bg-navy-900/50 z-[180] flex items-center justify-center p-4">
        <div className="bg-white border border-navy-100 w-full max-w-md p-[15px] space-y-4 animate-scale-in">
          <div className="flex items-start justify-between gap-3 border-b border-navy-100 pb-3 -mx-[15px] px-[15px]">
            <div className="min-w-0">
              <h4 className="font-serif font-bold text-navy-900 !text-[15px] sm:!text-base flex items-center gap-2">
                <Trash2 size={18} className="text-crimson shrink-0 hidden sm:block" />
                {passar.alvos.length > 1 ? "Pretende eliminar estas contas?" : "Pretende eliminar esta conta?"}
              </h4>
              {passar.precisa && (
                <p className="mt-1 text-[11px] sm:text-xs text-navy-900/60">
                  {passar.alvos.length > 1
                    ? "As contas dos docentes que pretende eliminar têm cadeiras e notas. Escolha o docente que passa a ficar com elas"
                    : "A conta do Docente que pretende eliminar tem cadeiras e notas. Escolha o docente que passa a ficar com elas"}
                </p>
              )}
            </div>
            <button type="button" onClick={() => setPassar(null)} className="shrink-0 h-6 flex items-center text-navy-900/50 hover:text-navy-900" aria-label="Fechar">
              <X size={18} />
            </button>
          </div>
          <p className="text-xs text-navy-900/80">{passar.alvos.map((c) => c.nome || c.email).join(", ")}</p>
          {passar.precisa && (
            <div className="flex flex-col sm:flex-row gap-2">
              <Select aria-label="Curso" value={passar.curso} onChange={(e) => setPassar({ ...passar, curso: e.target.value, para: "" })} className="esj-field">
                {CURSOS_DOCENCIA.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.titulo}</option>
                ))}
              </Select>
              <Select aria-label="Docente que fica com as cadeiras" value={passar.para} onChange={(e) => setPassar({ ...passar, para: e.target.value })} className="esj-field">
                <option value="">Escolha o docente</option>
                {/* Quem lecciona no curso, mais quem ainda não tem cadeiras em nenhum */}
                {(contas ?? [])
                  .filter((c) => !passar.alvos.some((a) => a.id === c.id))
                  .filter((c) => !cadeirasPorConta[c.id]?.length || cadeirasPorConta[c.id].some((k) => k.curso === passar.curso))
                  .map((c) => (
                    <option key={c.id} value={c.id}>{c.nome || c.email}</option>
                  ))}
              </Select>
            </div>
          )}
          <div className="flex justify-end gap-2 border-t border-navy-100 pt-3 -mx-[15px] px-[15px]">
            <button type="button" onClick={() => setPassar(null)} className="h-9 px-3 border border-navy-100 text-xs font-bold text-navy-900">
              Cancelar
            </button>
            <button type="button" disabled={(passar.precisa && !passar.para) || busy} onClick={() => void confirmarEliminar()} className="h-9 px-3 bg-navy-900 text-white text-xs font-bold disabled:opacity-50">
              {busy ? "A eliminar..." : passar.alvos.length > 1 ? "Eliminar contas" : "Eliminar conta"}
            </button>
          </div>
        </div>
      </div>
    )}

    {/* MODAL: Criar Nova Conta de Docente — fora do space-y-6 para o
        "fixed inset-0" não herdar margin-top do container e deixar uma
        faixa no topo sem o fundo transparente. */}
    {modalCriarAberto && (
        <div className="fixed inset-0 bg-navy-900/50 z-[180] flex items-center justify-center p-4">
          <div className="bg-white border border-navy-100 w-full max-w-md max-h-[90vh] overflow-y-auto p-[20px] space-y-4 animate-scale-in">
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

              <div>
                <h3 className="font-serif font-bold text-navy-900 text-base border-b border-navy-100 pb-3 mb-3">Enquadramento</h3>
                <SeletorCadeiras
                  catalogo={catalogo}
                  selecionadas={cadeirasSelCriar}
                  turmas={Array.from(new Set(["A", "B", ...Object.values(turmasDe).flatMap((v) => Object.keys(v).map((t) => t.slice(1)))])).sort()}
                  turmaDe={turmaDe}
                  onTurma={(chave, turma) => setTurmaDe((prev) => ({ ...prev, [chave]: turma }))}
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
