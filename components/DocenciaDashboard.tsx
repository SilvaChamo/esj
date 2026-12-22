"use client";

import { apagarCache } from "@/lib/cache-local";
import { NIVEIS } from "@/lib/admissao";
import { slugify } from "@/lib/cms";

import { getCurriculoPorCurso } from "@/lib/curriculo";

import useLarguraLateral from "@/components/useLarguraLateral";

import MenuUtilizador from "@/components/MenuUtilizador";

import { voltarSeImpersonar } from "@/lib/impersonar-cliente";
import Image from "next/image";
import Link from "next/link";
import { Fragment, FormEvent, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Folder,
  GraduationCap,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Save,
  Trash2,
  Share2,
  Upload,
  X,
  CalendarCheck,
} from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { eSuperAdmin, nomeDeUser } from "@/lib/gestao-auth";
import {
  CURSOS_DOCENCIA,
  TIPOS_MATERIAL_DOCENCIA,
  adicionarMaterialDocencia,
  agruparPorCadeira,
  cmsError,
  eliminarMaterialDocencia,
  isMissingTable,
  labelTipoMaterial,
  partilharComTurma,
  listMateriaisDocencia,
  type CursoDocenciaSlug,
  type MaterialDocencia,
  type TipoMaterialDocencia,
} from "@/lib/docencia";
import { listarMinhasCadeiras, type CadeiraAtribuida } from "@/lib/docencia-cadeiras";
import PautaCadeira from "@/components/docencia/PautaCadeira";
import PautaAdmissaoDocente from "@/components/docencia/PautaAdmissaoDocente";
import { type NotaEstudante, type ResultadoNota } from "@/lib/notas";
import SchemaInstall from "@/components/gestao/SchemaInstall";
import LeitorDocumento from "@/components/LeitorDocumento";
import Select from "@/components/Select";
import CalendarioAcademicoGestao from "@/components/gestao/CalendarioAcademicoGestao";

type Section = "materiais" | "partilhar" | "gerir" | "cadeiras" | "notas" | "calendario";
type Acesso = "a-verificar" | "negado" | "permitido" | "erro";

type EstudanteBusca = {
  id: string;
  email: string | null;
  nome: string | null;
  numeroEstudante: string | null;
  curso: CursoDocenciaSlug | null;
};

const RESULTADOS_NOTA: ResultadoNota[] = ["Aprovado", "Em Frequência", "Reprovado", "Excluído"];

export default function DocenciaDashboard({
  initialSection = "materiais",
}: {
  initialSection?: Section;
}) {
  const [section, setSection] = useState<Section>(initialSection);
  const [acesso, setAcesso] = useState<Acesso>("a-verificar");
  const [autor, setAutor] = useState<string | null>(null);
  const [autorId, setAutorId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [souSuperAdmin, setSouSuperAdmin] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const { aside, largura, aArrastar, alca } = useLarguraLateral("esj-docente-lateral", isSidebarCollapsed);
  const [menuMateriaisAberto, setMenuMateriaisAberto] = useState(true);

  // Lista de materiais
  const [materiais, setMateriais] = useState<MaterialDocencia[] | null>(null);
  const [needsSchema, setNeedsSchema] = useState(false);
  const [loading, setLoading] = useState(true);

  // Cadeiras atribuídas ao docente autenticado. `null` só passa a significar
  // "tabela não existe" depois de cadeirasCarregando ficar false — enquanto
  // ainda está a carregar, null não deve mostrar o aviso de criar tabela.
  const [minhasCadeiras, setMinhasCadeiras] = useState<CadeiraAtribuida[] | null>(null);
  const [cadeirasCarregando, setCadeirasCarregando] = useState(true);

  // Filtros de materiais
  const [curso, setCurso] = useState<CursoDocenciaSlug>(CURSOS_DOCENCIA[0].slug);
  const [ler, setLer] = useState<MaterialDocencia | null>(null);

  // Formulário de partilha
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [cadeiraForm, setCadeiraForm] = useState("");
  const [tipoForm, setTipoForm] = useState<TipoMaterialDocencia>("livro");
  const [anoForm, setAnoForm] = useState(1);
  const [regimeForm, setRegimeForm] = useState<"diurno" | "pos-laboral">("diurno");
  const [tituloForm, setTituloForm] = useState("");
  const [ficheiroForm, setFicheiroForm] = useState<File | null>(null);
  const [linkForm, setLinkForm] = useState("");

  // Formulário de lançamento de notas
  const [cadeiraNotaSel, setCadeiraNotaSel] = useState("");
  const [turmaNota, setTurmaNota] = useState("");
  // Minhas Cadeiras: semestre escolhido (vazio = o da primeira cadeira) e cadeira aberta
  const [semestreLista, setSemestreLista] = useState("");
  const [cursoLista, setCursoLista] = useState("");
  const [anoLista, setAnoLista] = useState("");
  const [regimeLista, setRegimeLista] = useState<"diurno" | "pos-laboral">("diurno");

  const [cadeiraLista, setCadeiraLista] = useState("");
  const [nivelLista, setNivelLista] = useState("");

  // Os selectores voltam onde o docente os deixou
  const guardarFiltro = (nome: string, valor: string) => localStorage.setItem(`esj_docente_${nome}`, valor);
  useEffect(() => {
    const ler = (nome: string) => localStorage.getItem(`esj_docente_${nome}`) ?? "";
    setCursoLista(ler("curso"));
    setCadeiraLista(ler("cadeira"));
    setNivelLista(ler("nivel"));
    setAnoLista(ler("ano"));
    setSemestreLista(ler("semestre"));
    if (ler("regime") === "pos-laboral") setRegimeLista("pos-laboral");
  }, []);
  const [cadeiraAberta, setCadeiraAberta] = useState("");
  const [turmasNota, setTurmasNota] = useState<string[]>([]);
  const [regimeNotaSel, setRegimeNotaSel] = useState<"diurno" | "pos-laboral">("diurno");

  // Modal de edição de plano analítico
  const [modalPlanoAberto, setModalPlanoAberto] = useState(false);
  const [cadeiraEditando, setCadeiraEditando] = useState<CadeiraAtribuida | null>(null);
  const [planoFicheiro, setPlanoFicheiro] = useState<File | null>(null);
  const [planoTitulo, setPlanoTitulo] = useState("");
  const [guardandoPlano, setGuardandoPlano] = useState(false);

  // Tipo de pauta selecionado para lançamento de notas
  const [tipoPautaSel, setTipoPautaSel] = useState<"admissao" | "frequencia" | "semestral" | "exame_final">("frequencia");
  const [menuNotasAberto, setMenuNotasAberto] = useState(false);
  const [buscaEstudante, setBuscaEstudante] = useState("");
  const [resultadosBusca, setResultadosBusca] = useState<EstudanteBusca[]>([]);
  const [buscandoEstudante, setBuscandoEstudante] = useState(false);
  const [estudanteSel, setEstudanteSel] = useState<EstudanteBusca | null>(null);
  const [teste1Form, setTeste1Form] = useState("");
  const [teste2Form, setTeste2Form] = useState("");
  const [trabalhoForm, setTrabalhoForm] = useState("");
  const [exameForm, setExameForm] = useState("");
  const [resultadoForm, setResultadoForm] = useState<ResultadoNota>("Em Frequência");
  const [notaBusy, setNotaBusy] = useState(false);
  const [notaToast, setNotaToast] = useState<string | null>(null);
  const [notaToastErro, setNotaToastErro] = useState(false);
  const [notasExpandidas, setNotasExpandidas] = useState<Record<string, boolean>>({});

  const verificarSessao = () => {
    setAcesso("a-verificar");
    const supabase = createBrowserSupabase();
    supabase.auth
      .getUser()
      .then(({ data }) => {
        const user = data.user;
        if (user) {
          setAcesso("permitido");
          setUserEmail(user.email ?? null);
          setSouSuperAdmin(eSuperAdmin(user));
          setAutor(eSuperAdmin(user) ? "Administrador" : nomeDeUser(user));
          setAutorId(user.id);
          listarMinhasCadeiras()
            .then(setMinhasCadeiras)
            .catch(() => setMinhasCadeiras([]))
            .finally(() => setCadeirasCarregando(false));
        } else {
          // Sessão confirmada como inexistente (não um erro) — permitir
          // visualização como visitante/docente em teste.
          setAcesso("permitido");
          setUserEmail("docente@esj.ac.mz");
          setAutor("Docente ESJ");
          setCadeirasCarregando(false);
        }
      })
      .catch(() => {
        // Falha a VERIFICAR a sessão (ex.: rede) — não é o mesmo que "sem
        // sessão", por isso nunca cai em "permitido": nega o acesso e deixa
        // tentar novamente, em vez de ficar preso ou abrir sem confirmar.
        setAcesso("erro");
      });
  };

  useEffect(() => {
    verificarSessao();
  }, []);

  const carregarMateriais = () => {
    setLoading(true);
    listMateriaisDocencia()
      .then((rows) => {
        setNeedsSchema(rows === null);
        setMateriais(rows ?? []);
      })
      .catch((err) => {
        setToast(cmsError(err));
        setMateriais([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (acesso === "permitido") {
      carregarMateriais();
    }
  }, [acesso]);

  // Lock scroll quando modal de leitura está aberto
  useEffect(() => {
    if (!ler) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [ler]);

  // Cursos onde este docente tem pelo menos uma cadeira atribuída (admin vê sempre tudo)
  const cursosPermitidos = useMemo(() => {
    if (souSuperAdmin || !minhasCadeiras || minhasCadeiras.length === 0) return CURSOS_DOCENCIA;
    const slugs = new Set(minhasCadeiras.map((c) => c.curso));
    return CURSOS_DOCENCIA.filter((c) => slugs.has(c.slug));
  }, [souSuperAdmin, minhasCadeiras]);

  // Cadeiras atribuídas ao docente dentro do curso selecionado no formulário de partilha
  const minhasCadeirasDoCurso = useMemo(
    () => (minhasCadeiras ?? []).filter((c) => c.curso === curso),
    [minhasCadeiras, curso]
  );

  const anoSel = anoLista || "1";
  const semestreSel = semestreLista || "1";
  const selectoresTurma = (
    <>
      <div className="w-32 shrink-0">
        <Select className="esj-field w-full" aria-label="Ano" value={anoSel} onChange={(e) => { setAnoLista(e.target.value); guardarFiltro("ano", e.target.value); }}>
          {[1, 2, 3, 4].map((n) => (
            <option key={n} value={String(n)}>{n}º Ano</option>
          ))}
        </Select>
      </div>
      <div className="w-40 shrink-0">
        <Select className="esj-field w-full" aria-label="Semestre" value={semestreSel} onChange={(e) => { setSemestreLista(e.target.value); guardarFiltro("semestre", e.target.value); }}>
          <option value="1">1º Semestre</option>
          <option value="2">2º Semestre</option>
        </Select>
      </div>
      <div className="w-40 shrink-0">
        <Select className="esj-field w-full" aria-label="Regime" value={regimeLista} onChange={(e) => { setRegimeLista(e.target.value as "diurno" | "pos-laboral"); guardarFiltro("regime", e.target.value); }}>
          <option value="diurno">Laboral</option>
          <option value="pos-laboral">Pós-laboral</option>
        </Select>
      </div>
    </>
  );

  // Uma cadeira de outro curso conta como «Todas as cadeiras»
  const cadeiraSel = minhasCadeirasDoCurso.some((c) => c.cadeiraNome === cadeiraLista) ? cadeiraLista : "";
  const escolherCadeira = (nome: string) => {
    setCadeiraLista(nome);
    guardarFiltro("cadeira", nome);
    // O ano e o semestre acompanham a cadeira escolhida, para ela não ficar escondida
    const c = minhasCadeirasDoCurso.find((x) => x.cadeiraNome === nome);
    if (!c) return;
    setAnoLista(String(c.ano ?? "1"));
    guardarFiltro("ano", String(c.ano ?? "1"));
    setSemestreLista(String(c.semestre ?? "1"));
    guardarFiltro("semestre", String(c.semestre ?? "1"));
  };

  // shortcut: as cadeiras atribuídas são todas de licenciatura; guardar o nível na atribuição quando houver pós-graduação
  const nivelSel = nivelLista || "Licenciatura";
  const seletorNivel = (
    <div className="w-44 shrink-0">
      <Select className="esj-field w-full" aria-label="Nível" value={nivelSel} onChange={(e) => { setNivelLista(e.target.value); guardarFiltro("nivel", e.target.value); }}>
        {NIVEIS.map((n) => (
          <option key={n} value={n}>{n}</option>
        ))}
      </Select>
    </div>
  );

  const materiaisFiltrados = useMemo(() => {
    // O docente só vê material das cadeiras que lhe foram atribuídas
    // Ano e semestre vêm da cadeira; material sem regime vale para os dois
    const lista = (materiais ?? []).filter((m) => {
      if (nivelSel !== "Licenciatura" || m.curso !== curso || (m.regime && m.regime !== regimeLista) || (cadeiraSel && m.cadeira !== cadeiraSel)) return false;
      const cadeira = minhasCadeirasDoCurso.find((c) => c.cadeiraNome === m.cadeira);
      if (!cadeira) return souSuperAdmin || !minhasCadeiras?.length;
      return String(m.ano ?? cadeira.ano) === anoSel && String(cadeira.semestre) === semestreSel;
    });
    return lista;
  }, [materiais, curso, souSuperAdmin, minhasCadeiras, minhasCadeirasDoCurso, anoSel, semestreSel, regimeLista, cadeiraSel, nivelSel]);

  const cadeiras = useMemo(
    () => agruparPorCadeira(materiaisFiltrados),
    [materiaisFiltrados]
  );

  // Cadeira selecionada no formulário de lançamento de notas (curso::codigo)
  const cadeiraNotaInfo = useMemo(() => {
    const [cursoSel, codigoSel] = cadeiraNotaSel.split("::");
    return (minhasCadeiras ?? []).find((c) => c.curso === cursoSel && c.cadeiraCodigo === codigoSel) || null;
  }, [cadeiraNotaSel, minhasCadeiras]);

  const mediaCalculada = useMemo(() => {
    const t1 = Number(teste1Form);
    const t2 = Number(teste2Form);
    const tr = Number(trabalhoForm);
    if (!teste1Form || !teste2Form || !trabalhoForm) return null;
    if (!Number.isFinite(t1) || !Number.isFinite(t2) || !Number.isFinite(tr)) return null;
    return Math.round((t1 * 0.3 + t2 * 0.3 + tr * 0.4) * 10) / 10;
  }, [teste1Form, teste2Form, trabalhoForm]);

  // Auto-seleccionar a primeira cadeira quando as cadeiras carregam
  useEffect(() => {
    if (cadeiraNotaSel === "" && minhasCadeiras && minhasCadeiras.length > 0) {
      const primeira = minhasCadeiras[0];
      setCadeiraNotaSel(`${primeira.curso}::${primeira.cadeiraCodigo}`);
    }
  }, [minhasCadeiras]);


  useEffect(() => {
    const q = buscaEstudante.trim();
    if (q.length < 2) {
      setResultadosBusca([]);
      return;
    }
    setBuscandoEstudante(true);
    const t = setTimeout(() => {
      fetch(`/api/estudantes-busca?q=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((r) => setResultadosBusca(r.estudantes ?? []))
        .catch(() => setResultadosBusca([]))
        .finally(() => setBuscandoEstudante(false));
    }, 350);
    return () => clearTimeout(t);
  }, [buscaEstudante]);

  const limparFormularioNota = () => {
    setEstudanteSel(null);
    setBuscaEstudante("");
    setResultadosBusca([]);
    setTeste1Form("");
    setTeste2Form("");
    setTrabalhoForm("");
    setExameForm("");
    setResultadoForm("Em Frequência");
  };

  const carregarNotaExistente = (linha: NotaEstudante) => {
    setEstudanteSel({
      id: linha.estudanteId,
      email: null,
      nome: linha.nomeEstudante,
      numeroEstudante: linha.numeroEstudante,
      curso: linha.curso,
    });
    setBuscaEstudante("");
    setResultadosBusca([]);
    setTeste1Form(linha.teste1 !== null ? String(linha.teste1) : "");
    setTeste2Form(linha.teste2 !== null ? String(linha.teste2) : "");
    setTrabalhoForm(linha.trabalho !== null ? String(linha.trabalho) : "");
    setExameForm(linha.exameNormal !== null ? String(linha.exameNormal) : "");
    setResultadoForm(linha.resultado);
  };

  const lancarNota = async (e: FormEvent) => {
    e.preventDefault();
    setNotaToast(null);
    if (!cadeiraNotaInfo) {
      setNotaToast("Selecione a cadeira.");
      setNotaToastErro(true);
      return;
    }
    if (!estudanteSel) {
      setNotaToast("Pesquise e selecione o estudante a avaliar.");
      setNotaToastErro(true);
      return;
    }
    if (!estudanteSel.numeroEstudante) {
      setNotaToast("Este estudante não tem número de estudante definido na conta — peça-lhe para o preencher em Configurações.");
      setNotaToastErro(true);
      return;
    }
    setNotaBusy(true);
    try {
      const res = await fetch("/api/docencia-notas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          estudanteId: estudanteSel.id,
          numeroEstudante: estudanteSel.numeroEstudante,
          nomeEstudante: estudanteSel.nome || estudanteSel.email,
          curso: cadeiraNotaInfo.curso,
          cadeiraCodigo: cadeiraNotaInfo.cadeiraCodigo,
          cadeiraNome: cadeiraNotaInfo.cadeiraNome,
          ano: cadeiraNotaInfo.ano,
          semestre: cadeiraNotaInfo.semestre,
          teste1: teste1Form || null,
          teste2: teste2Form || null,
          trabalho: trabalhoForm || null,
          exameNormal: exameForm || null,
          mediaFinal: mediaCalculada,
          resultado: resultadoForm,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Não foi possível lançar a nota.");
      setNotaToast(`Nota de ${estudanteSel.nome || estudanteSel.email} publicada — já visível no painel do estudante.`);
      setNotaToastErro(false);
      limparFormularioNota();
    } catch (err) {
      setNotaToast(err instanceof Error ? err.message : "Não foi possível lançar a nota.");
      setNotaToastErro(true);
    } finally {
      setNotaBusy(false);
    }
  };

  const submeterPartilha = async (e: FormEvent) => {
    e.preventDefault();
    setToast(null);
    // Um livro sugere-se com o ficheiro ou só com o link
    const eLink = tipoForm === "link" || (tipoForm === "livro" && !ficheiroForm && Boolean(linkForm.trim()));
    if (eLink ? !linkForm.trim() : !ficheiroForm) {
      setToast(eLink ? "Indique o endereço do link." : tipoForm === "livro" ? "Seleccione um ficheiro ou indique o link do livro" : "Por favor selecione um ficheiro.");
      return;
    }
    if (!cadeiraForm.trim() || !tituloForm.trim()) {
      setToast("Preencha a cadeira e o título do material.");
      return;
    }
    setBusy(true);
    try {
      await adicionarMaterialDocencia({
        curso,
        cadeira: cadeiraForm.trim(),
        tipo: tipoForm,
        ano: anoForm,
        regime: regimeForm,
        titulo: tituloForm.trim(),
        ficheiro: eLink ? linkForm : ficheiroForm!,
        autor: autor || "Docente ESJ",
        autorId,
      });
      setCadeiraForm("");
      setTituloForm("");
      setFicheiroForm(null);
      setLinkForm("");
      setToast("Material publicado com sucesso!");
      carregarMateriais();
      setSection("materiais");
    } catch (err) {
      if (isMissingTable(err)) {
        setNeedsSchema(true);
      } else {
        setToast(cmsError(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const itemMaterial = (m: MaterialDocencia) => (
    <li
                          key={m.id}
                          className="p-5 hover:bg-cream/40 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                        >
                          <div className="flex items-start gap-3.5 min-w-0">
                            <div className="p-2.5 bg-sky/10 rounded text-sky shrink-0 mt-0.5">
                              <FileText size={20} />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <span className="px-2 py-0.5 bg-sky/10 text-sky text-[10px] font-bold uppercase tracking-wider rounded">
                                  {labelTipoMaterial(m.tipo)}
                                </span>
                                {m.createdAt && (
                                  <span className="text-[11px] text-navy-900/40">
                                    · {new Date(m.createdAt).toLocaleDateString("pt-PT")}
                                  </span>
                                )}
                              </div>
                              <h4 className="font-serif text-base font-bold text-navy-900 leading-snug">
                                {m.titulo}
                              </h4>
                              <p className="text-xs text-navy-900/55 mt-0.5">
                                Partilhado por: <span className="font-medium text-navy-900/80">{m.autor || "Docente"}</span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 w-full md:w-auto border-t border-navy-100 pt-3 md:border-0 md:pt-0">
                            <button
                              type="button"
                              onClick={() => abrirMaterial(m)}
                              className="botao-card flex-1 md:flex-none justify-center inline-flex items-center gap-1.5 bg-navy-900 hover:bg-sky text-white text-xs font-bold px-3.5 py-2 rounded transition-colors"
                            >
                              <Eye size={14} />
                              <span>Visualizar</span>
                            </button>
                            <a
                              href={m.ficheiro}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="botao-card flex-1 md:flex-none justify-center inline-flex items-center gap-1.5 border border-navy-100 hover:border-sky text-navy-900 text-xs font-semibold px-3.5 py-2 rounded transition-colors"
                            >
                              <span>Baixar</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => eliminarMaterial(m)}
                              title="Eliminar material"
                              className="p-2 text-navy-900/40 hover:text-crimson transition-colors"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </li>
  );

  // Os links abrem noutro separador; os ficheiros, no leitor
  const abrirMaterial = (m: MaterialDocencia) => (m.tipo === "link" || !m.ficheiro.includes("/storage/v1/object/") ? window.open(m.ficheiro, "_blank", "noopener") : setLer(m));

  // Janela «Partilhar» de um ficheiro já publicado
  // Gerir Ficheiros: 20 documentos por página
  const [paginaGerir, setPaginaGerir] = useState(1);
  const paginasGerir = Math.max(1, Math.ceil((materiais?.length ?? 0) / 20));
  const paginaActualGerir = Math.min(paginaGerir, paginasGerir); // ao eliminar o último de uma página, recua
  const inicioGerir = (paginaActualGerir - 1) * 20;

  const [aPartilhar, setAPartilhar] = useState<MaterialDocencia[] | null>(null);
  // Gerir Ficheiros: documentos marcados para acções em conjunto
  const [marcados, setMarcados] = useState<string[]>([]);
  const [anoDestino, setAnoDestino] = useState(1);
  const [regimeDestino, setRegimeDestino] = useState<"diurno" | "pos-laboral">("diurno");
  const [avisoDestino, setAvisoDestino] = useState("");

  const anoDaCadeira = (m: MaterialDocencia) =>
    getCurriculoPorCurso(m.curso, "diurno").find((c) => slugify(c.nome) === m.cadeiraSlug)?.ano;

  const abrirPartilha = (m: MaterialDocencia) => {
    setAPartilhar([m]);
    setAnoDestino(m.ano ?? anoDaCadeira(m) ?? 1);
    setRegimeDestino(m.regime ?? "diurno");
    setAvisoDestino("");
  };

  const confirmarPartilha = async (e: FormEvent) => {
    e.preventDefault();
    if (!aPartilhar) return;
    // Fica de fora o que essa turma já tem
    const porPartilhar = aPartilhar.filter(
      (m) =>
        !(materiais ?? []).some(
          (x) =>
            x.curso === m.curso &&
            x.cadeiraSlug === m.cadeiraSlug &&
            x.titulo === m.titulo &&
            x.ficheiro === m.ficheiro &&
            (!x.regime || x.regime === regimeDestino) &&
            (x.ano ?? anoDaCadeira(x)) === anoDestino
        )
    );
    if (!porPartilhar.length) {
      setAvisoDestino(aPartilhar.length > 1 ? "Essa turma já tem estes materiais" : "Essa turma já tem este material");
      return;
    }
    setBusy(true);
    try {
      for (const m of porPartilhar) {
        await partilharComTurma(m, { ano: anoDestino, regime: regimeDestino, autor: autor || "Docente ESJ", autorId });
      }
      setAPartilhar(null);
      setMarcados([]);
      setToast(porPartilhar.length > 1 ? "Materiais partilhados com a turma" : "Material partilhado com a turma");
      carregarMateriais();
    } catch (err) {
      setAvisoDestino(cmsError(err));
    } finally {
      setBusy(false);
    }
  };

  const eliminarMarcados = async () => {
    if (!window.confirm(`Tem a certeza que deseja eliminar ${marcados.length} documento(s)?`)) return;
    try {
      for (const id of marcados) await eliminarMaterialDocencia(id);
      setToast("Materiais eliminados");
    } catch (err) {
      setToast(cmsError(err));
    } finally {
      setMarcados([]);
      carregarMateriais();
    }
  };

  const eliminarMaterial = async (m: MaterialDocencia) => {
    if (!window.confirm(`Tem a certeza que deseja eliminar «${m.titulo}»?`)) return;
    try {
      await eliminarMaterialDocencia(m.id);
      setMarcados((ids) => ids.filter((id) => id !== m.id));
      setToast("Material eliminado.");
      carregarMateriais();
    } catch (err) {
      setToast(cmsError(err));
    }
  };

  const abrirModalPlano = (cadeira: CadeiraAtribuida) => {
    setCadeiraEditando(cadeira);
    setPlanoFicheiro(null);
    setPlanoTitulo(`Plano analítico de ${cadeira.cadeiraNome}`);
    setToast(null);
    setModalPlanoAberto(true);
  };

  const guardarPlanoAnalitico = async () => {
    if (!cadeiraEditando) return;
    const titulo = planoTitulo.trim();
    if (!titulo) {
      setToast("Indique o título do plano analítico");
      return;
    }
    if (!planoFicheiro || planoFicheiro.type !== "application/pdf") {
      setToast("Anexe o plano analítico em PDF");
      return;
    }
    setGuardandoPlano(true);
    setToast(null);
    try {
      // Um só envio para os estudantes do curso, ano e regime escolhidos
      await adicionarMaterialDocencia({
        curso: cadeiraEditando.curso,
        cadeira: cadeiraEditando.cadeiraNome,
        tipo: "outro",
        ano: cadeiraEditando.ano ?? undefined,
        regime: regimeLista,
        titulo: /^plano anal[ií]tico/i.test(titulo) ? titulo : `Plano analítico: ${titulo}`,
        ficheiro: planoFicheiro,
        autor: autor || "Docente ESJ",
        autorId,
      });
      setToast("Plano analítico enviado aos estudantes");
      setModalPlanoAberto(false);
      carregarMateriais();
    } catch (err) {
      setToast(cmsError(err));
    } finally {
      setGuardandoPlano(false);
    }
  };

  const sair = async () => {
    if (await voltarSeImpersonar()) return;
    try {
      const supabase = createBrowserSupabase();
      apagarCache("pauta:");
      await supabase.auth.signOut();
    } catch {
      /* ignore */
    }
    window.location.href = "/";
  };

  if (acesso === "a-verificar") {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center p-6">
        <p className="text-sm font-semibold text-navy-900/60">A carregar o Painel do Docente…</p>
      </div>
    );
  }

  return (
    <div className="painel min-h-screen bg-cream flex flex-col lg:flex-row">
      {/* Cabeçalho Mobile */}
      <header className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-navy-900 border-b border-white/10 z-[80] flex items-center justify-between px-4">
        <span className="flex items-center gap-2.5 overflow-hidden">
          <Image
            src="/esj-logo-mark.webp"
            alt="ESJ"
            width={32}
            height={32}
            className="h-8 w-8 object-contain rounded-sm shrink-0"
          />
          <span className="font-serif font-bold text-white text-sm truncate">
            Painel do Docente
          </span>
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <MenuUtilizador email={userEmail ?? ""} onPainel={() => setSection("materiais")} onSair={sair} />
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((v) => !v)}
            className="p-2 text-white/80 hover:text-white"
          >
            {isMobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>

      {/* Overlay Mobile */}
      {isMobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/60 z-[70]"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar de Administração para Docentes */}
      <aside
        ref={aside}
        style={{ "--lateral": `${largura}px` } as React.CSSProperties}
        className={`fixed inset-y-0 left-0 z-[80] lg:z-30 lg:sticky lg:top-0 lg:h-screen lg:self-start bg-navy-900 text-white border-r border-white/10 shrink-0 flex flex-col transition-all duration-300 transform ${aArrastar ? "!transition-none select-none" : ""} ${isMobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          } ${isSidebarCollapsed ? "lg:w-20" : "lg:w-[var(--lateral)]"} w-[260px]`}
      >
        {/* Topo da Sidebar */}
        <div className="h-16 shrink-0 px-5 border-b border-white/10 flex items-center gap-3">
          <Image
            src="/esj-logo-mark.webp"
            alt="ESJ Logo"
            width={38}
            height={38}
            className="h-9 w-9 object-contain rounded-sm shrink-0"
          />
          {!isSidebarCollapsed && (
            <div className="min-w-0 overflow-hidden">
              <h1 className="font-serif font-bold text-white text-base leading-tight truncate">
                Painel do Docente
              </h1>
              <p className="text-[11px] text-white/50 truncate">Gestão de Materiais ESJ</p>
            </div>
          )}
        </div>

        {/* Navegação principal */}
        <nav className="flex-1 pb-4 overflow-y-auto">
          {(() => {
            const activo = section === "cadeiras" || section === "materiais";
            const marca = "relative text-sky-300 before:absolute before:inset-y-0 before:left-0 before:w-1.5 before:rounded-r-md before:bg-sky-300";
            return (
              <div>
                <button
                  type="button"
                  onClick={() => {
                    if (section === "cadeiras" && !isSidebarCollapsed) return setMenuMateriaisAberto((v) => !v);
                    setMenuMateriaisAberto(true);
                    setSection("cadeiras");
                    setIsMobileMenuOpen(false);
                  }}
                  title="Minhas Cadeiras"
                  aria-expanded={menuMateriaisAberto}
                  className={`w-full flex items-center gap-3 ${isSidebarCollapsed ? "lg:justify-center lg:px-0 px-5" : "px-5"} py-2.5 text-sm leading-snug font-bold text-left transition-colors ${activo ? marca : "text-white/70 hover:text-white"}`}
                >
                  <GraduationCap size={21} className="shrink-0" />
                  {!isSidebarCollapsed && <span className="truncate">Minhas Cadeiras</span>}
                </button>
                {menuMateriaisAberto && !isSidebarCollapsed && (
                  <div className="relative bg-black/20 py-0.5">
                    <div className="absolute left-[26px] top-1 bottom-1 w-px bg-white/10" />
                    {cursosPermitidos.map((c) => {
                      const escolhido = curso === c.slug && section === "materiais";
                      return (
                        <button
                          key={c.slug}
                          type="button"
                          onClick={() => {
                            setCurso(c.slug);
                            setSection("materiais");
                            setIsMobileMenuOpen(false);
                          }}
                          title={c.titulo}
                          className={`relative w-full flex items-center gap-3 pl-11 pr-5 py-2 text-xs text-left transition-colors ${escolhido ? "text-sky-300 font-bold" : "text-white/60 hover:bg-white/5 hover:text-white"}`}
                        >
                          {escolhido && <div className="absolute left-[26px] top-1/2 -translate-y-1/2 h-4 w-[2px] bg-sky-300" />}
                          <BookOpen size={13} className="shrink-0" />
                          <span className="truncate">{c.titulo}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          <button
            type="button"
            onClick={() => {
              setTipoPautaSel("admissao");
              setSection("notas");
              setIsMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 ${isSidebarCollapsed ? "lg:justify-center lg:px-0 px-5" : "px-5"} py-2.5 text-sm leading-snug text-left transition-colors ${section === "notas" && tipoPautaSel === "admissao"
                ? "relative bg-sky/10 text-sky-300 font-bold border-l-2 border-transparent before:absolute before:inset-y-0 before:-left-0.5 before:w-1.5 before:rounded-r-md before:bg-sky-300"
                : "text-white/70 hover:bg-white/5 hover:text-white border-l-2 border-transparent"
              }`}
          >
            <ClipboardList size={21} className="shrink-0" />
            {!isSidebarCollapsed && <span className="truncate">Pauta de Admissão</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setTipoPautaSel("frequencia");
              setSection("notas");
              setIsMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 ${isSidebarCollapsed ? "lg:justify-center lg:px-0 px-5" : "px-5"} py-2.5 text-sm leading-snug text-left transition-colors ${section === "notas" && tipoPautaSel === "frequencia"
                ? "relative bg-sky/10 text-sky-300 font-bold border-l-2 border-transparent before:absolute before:inset-y-0 before:-left-0.5 before:w-1.5 before:rounded-r-md before:bg-sky-300"
                : "text-white/70 hover:bg-white/5 hover:text-white border-l-2 border-transparent"
              }`}
          >
            <ClipboardList size={21} className="shrink-0" />
            {!isSidebarCollapsed && <span className="truncate">Pauta de Frequência</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setTipoPautaSel("semestral");
              setSection("notas");
              setIsMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 ${isSidebarCollapsed ? "lg:justify-center lg:px-0 px-5" : "px-5"} py-2.5 text-sm leading-snug text-left transition-colors ${section === "notas" && tipoPautaSel === "semestral"
                ? "relative bg-sky/10 text-sky-300 font-bold border-l-2 border-transparent before:absolute before:inset-y-0 before:-left-0.5 before:w-1.5 before:rounded-r-md before:bg-sky-300"
                : "text-white/70 hover:bg-white/5 hover:text-white border-l-2 border-transparent"
              }`}
          >
            <ClipboardList size={21} className="shrink-0" />
            {!isSidebarCollapsed && <span className="truncate">Pauta Semestral</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setTipoPautaSel("exame_final");
              setSection("notas");
              setIsMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 ${isSidebarCollapsed ? "lg:justify-center lg:px-0 px-5" : "px-5"} py-2.5 text-sm leading-snug text-left transition-colors ${section === "notas" && tipoPautaSel === "exame_final"
                ? "relative bg-sky/10 text-sky-300 font-bold border-l-2 border-transparent before:absolute before:inset-y-0 before:-left-0.5 before:w-1.5 before:rounded-r-md before:bg-sky-300"
                : "text-white/70 hover:bg-white/5 hover:text-white border-l-2 border-transparent"
              }`}
          >
            <ClipboardList size={21} className="shrink-0" />
            {!isSidebarCollapsed && <span className="truncate">Pauta de Exame Final</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setSection("gerir");
              setIsMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 ${isSidebarCollapsed ? "lg:justify-center lg:px-0 px-5" : "px-5"} py-2.5 text-sm leading-snug text-left transition-colors ${section === "gerir"
                ? "relative bg-sky/10 text-sky-300 font-bold border-l-2 border-transparent before:absolute before:inset-y-0 before:-left-0.5 before:w-1.5 before:rounded-r-md before:bg-sky-300"
                : "text-white/70 hover:bg-white/5 hover:text-white border-l-2 border-transparent"
              }`}
          >
            <Folder size={21} className="shrink-0" />
            {!isSidebarCollapsed && <span className="truncate">Gerir Ficheiros</span>}
          </button>
          <button
            type="button"
            onClick={() => {
              setSection("calendario");
              setIsMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 ${isSidebarCollapsed ? "lg:justify-center lg:px-0 px-5" : "px-5"} py-2.5 text-sm leading-snug text-left transition-colors ${section === "calendario"
                ? "relative bg-sky/10 text-sky-300 font-bold border-l-2 border-transparent before:absolute before:inset-y-0 before:-left-0.5 before:w-1.5 before:rounded-r-md before:bg-sky-300"
                : "text-white/70 hover:bg-white/5 hover:text-white border-l-2 border-transparent"
              }`}
          >
            <CalendarCheck size={21} className="shrink-0" />
            {!isSidebarCollapsed && <span className="truncate">Calendário Académico</span>}
          </button>
        </nav>

        {/* Rodapé da Sidebar (Utilizador com botão de expandir / colapsar) */}
        <div className={`p-4 bg-black/20 flex items-center gap-3 ${isSidebarCollapsed ? "lg:flex-col lg:px-0 justify-between lg:justify-center" : "justify-between"}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-full bg-sky flex items-center justify-center text-navy-900 font-bold text-xs shrink-0">
              {autor ? autor[0].toUpperCase() : "D"}
            </div>
            {!isSidebarCollapsed && (
              <div className="min-w-0 overflow-hidden">
                <p className="text-xs font-bold text-white truncate">{autor || "Docente ESJ"}</p>
                <p className="text-[10px] text-white/50 truncate">{userEmail || "Docência"}</p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsSidebarCollapsed((v) => !v)}
            title={isSidebarCollapsed ? "Expandir barra lateral" : "Colapsar barra lateral"}
            className="hidden lg:flex p-2 text-white/60 hover:text-white hover:bg-white/10 rounded transition-colors shrink-0"
          >
            {isSidebarCollapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={18} />}
          </button>
        </div>
        {alca}
      </aside>

      {/* Conteúdo Principal do Dashboard */}
      <main className="painel-conteudo flex-1 min-w-0 pt-16 lg:pt-0">
        {/* Barra superior de navegação interna */}
        <header className="sticky top-0 z-30 min-h-[64px] lg:h-16 bg-navy-900 text-white border-b border-white/10 px-4 sm:px-5 py-2 flex items-center justify-between gap-4 shadow-sm">
          <div>
            <h2 className="font-serif text-lg lg:text-xl font-bold text-white">
              {section === "materiais" && `Materiais Académicos — ${CURSOS_DOCENCIA.find((c) => c.slug === curso)?.titulo || "Todos os Cursos"}`}
              {section === "partilhar" && "Partilhar Novo Material de Ensino"}
              {section === "gerir" && "Gestão e Remoção de Ficheiros"}
              {section === "calendario" && "Calendário Académico"}
              {section === "cadeiras" && "Minhas Cadeiras Leccionadas"}
              {section === "notas" && `Lançamento de Notas — ${tipoPautaSel === "admissao" ? "Pauta de Admissão" : tipoPautaSel === "frequencia" ? "Pauta de Frequência" : tipoPautaSel === "semestral" ? "Pauta Semestral" : "Pauta de Exame Final"}`}
            </h2>
            <span className="text-[11px] font-bold tracking-widest text-sky uppercase mt-0.5 block">
              Docência · ESJ
            </span>
          </div>

          <div className="hidden lg:flex items-center gap-3">
            <MenuUtilizador email={userEmail ?? ""} onPainel={() => setSection("materiais")} onSair={sair} />
          </div>
        </header>

        {/* Notificações Toast */}
        {toast && (
          <div className="mx-6 mt-4 p-4 bg-sky/10 border border-sky/30 rounded text-xs font-semibold text-navy-900 flex items-center justify-between gap-4">
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-navy-900/60 hover:text-navy-900"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Instalação do Schema Supabase se necessário */}
        {needsSchema && (
          <div className="p-4 sm:p-5">
            <SchemaInstall
              titulo="Criar a tabela de Docência no Supabase"
              descricao="A secção de Docência requer a tabela de materiais no banco de dados."
              onVerificar={carregarMateriais}
            />
          </div>
        )}

        {!cadeirasCarregando && minhasCadeiras === null && (
          <div className="p-4 sm:p-5">
            <SchemaInstall
              titulo="Criar a tabela de Cadeiras de Docência no Supabase"
              descricao="Para atribuir cadeiras aos docentes e mostrar «Minhas Cadeiras» é preciso criar esta tabela."
              onVerificar={() => listarMinhasCadeiras().then(setMinhasCadeiras)}
            />
          </div>
        )}


        {/* SECÇÃO: MATERIAIS ACADÉMICOS */}
        {section === "materiais" && (
          <div className="p-4 sm:p-5 space-y-5">

            {/* Barra de filtros */}
            <div className="-mx-4 sm:-mx-5 -mt-4 sm:-mt-5 bg-white border-b border-navy-100 !px-4 sm:!px-5 py-3 !pb-5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
              <div className="sm:flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 [&>div]:!w-auto">
              {seletorNivel}
              <div className="w-64 shrink-0">
                <Select className="esj-field w-full" aria-label="Cadeira" value={cadeiraSel} onChange={(e) => escolherCadeira(e.target.value)}>
                  <option value="">Todas as cadeiras</option>
                  {minhasCadeirasDoCurso.map((c) => (
                    <option key={c.id} value={c.cadeiraNome}>{c.cadeiraNome}</option>
                  ))}
                </Select>
              </div>
              {selectoresTurma}
              </div>
              <button
                type="button"
                onClick={() => setSection("partilhar")}
                className="w-full sm:w-auto sm:ml-auto inline-flex items-center justify-center gap-2 bg-leaf hover:bg-crimson text-white text-xs font-bold px-4 h-9 rounded transition-colors whitespace-nowrap"
              >
                <Upload size={16} />
                <span>Partilhar Material</span>
              </button>
            </div>

            {/* Conteúdo por Cadeira */}
            {loading ? (
              <div className="bg-white border border-navy-100 p-8 text-center text-sm text-navy-900/60">
                A carregar…
              </div>
            ) : cadeiras.length === 0 ? (
              <div className="bg-white border border-navy-100 p-12 text-center">
                <p className="text-sm md:text-base font-serif font-bold text-navy-900">
                  Nenhum material encontrado
                </p>
                <p className="mt-1 text-sm text-navy-900/60">
                  Ainda não há materiais partilhados para este curso ou pesquisa.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {cadeiras.map((cadeira) => (
                  <div
                    key={cadeira.slug}
                    className="bg-white border border-navy-100 rounded shadow-sm overflow-hidden"
                  >
                    <div className="px-6 py-4 border-b border-navy-100 bg-navy-100/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setCadeiraAberta(cadeiraAberta === cadeira.slug ? "" : cadeira.slug)}
                        aria-expanded={cadeiras.length === 1 || cadeiraAberta === cadeira.slug}
                        className="flex items-center gap-2 min-w-0 text-left"
                      >
                        <ChevronDown size={18} className={`shrink-0 text-navy-900/60 transition-transform ${cadeiras.length === 1 || cadeiraAberta === cadeira.slug ? "" : "-rotate-90"}`} />
                        <h3 className="titulo-cadeira font-serif text-lg font-bold text-navy-900">
                          {cadeira.nome}
                        </h3>
                      </button>
                      <span className="w-full sm:w-auto text-center whitespace-nowrap text-xs font-bold text-navy-900/50 bg-white px-2.5 py-1 rounded border border-navy-100">
                        {cadeira.materiais.length} {cadeira.materiais.length === 1 ? "ficheiro" : "ficheiros"}
                      </span>
                    </div>

                    {(cadeiras.length === 1 || cadeiraAberta === cadeira.slug) && (
                      <ul className="divide-y divide-navy-100">
                        {cadeira.materiais.map(itemMaterial)}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SECÇÃO: MINHAS CADEIRAS */}
        {section === "cadeiras" && (() => {
          const cursoEscolhido = cursoLista || "todas";
          const doSemestre = (minhasCadeiras ?? []).filter((c) => nivelSel === "Licenciatura" && (cursoEscolhido === "todas" || c.curso === cursoEscolhido) && String(c.ano) === anoSel && String(c.semestre) === semestreSel);
          const meusCursos = CURSOS_DOCENCIA.filter((x) => minhasCadeiras?.some((c) => c.curso === x.slug));
          return (
          <div className="p-4 sm:p-5 space-y-5">
            {!!minhasCadeiras?.length && (
              <div className="-mx-4 sm:-mx-5 -mt-4 sm:-mt-5 bg-white border-b border-navy-100 !px-4 sm:!px-5 py-3 !pb-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 [&>div]:!w-auto">
                    {seletorNivel}
                    <div className="w-48 shrink-0">
                      <Select className="esj-field w-full" aria-label="Curso" value={cursoEscolhido} onChange={(e) => { setCursoLista(e.target.value); guardarFiltro("curso", e.target.value); }}>
                        <option value="todas">Todas as cadeiras</option>
                        {meusCursos.map((x) => (
                          <option key={x.slug} value={x.slug}>{x.titulo}</option>
                        ))}
                      </Select>
                    </div>
                    {selectoresTurma}
              </div>
            )}

            {souSuperAdmin && (
              <div className="p-4 bg-sky/10 border border-sky/30 rounded text-xs font-semibold text-navy-900">
                Como administrador, tem acesso a todos os cursos e cadeiras, independentemente de atribuição.
              </div>
            )}

            {!minhasCadeiras || minhasCadeiras.length === 0 ? (
              <div className="bg-white border border-navy-100 p-12 text-center">
                <GraduationCap size={36} className="mx-auto text-navy-900/30 mb-3" />
                <p className="text-sm md:text-base font-serif font-bold text-navy-900">
                  Ainda não tem cadeiras atribuídas
                </p>
                <p className="mt-1 text-sm text-navy-900/60">
                  Peça à Gestão da ESJ para lhe atribuir as cadeiras que lecciona — só depois poderá lançar notas nelas.
                </p>
              </div>
            ) : (
              <div className="bg-white border border-navy-100 rounded-lg shadow-sm overflow-hidden">
                <ul className="divide-y divide-navy-100">
                  {doSemestre.map((c) => (
                    <li key={c.id} className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="min-w-0">
                        <p className="titulo-cadeira font-serif font-bold text-navy-900">{c.cadeiraNome}</p>
                        <p className="text-xs text-navy-900/55 mt-0.5">
                          {CURSOS_DOCENCIA.find((cur) => cur.slug === c.curso)?.titulo} · {c.cadeiraCodigo}
                          {c.ano && c.semestre ? ` · ${c.ano}º Ano · ${c.semestre}º Semestre` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={() => abrirModalPlano(c)}
                          title="Editar Plano Analítico"
                          className="botao-card w-full sm:w-auto justify-center inline-flex items-center gap-1.5 px-3 py-1.5 bg-sky/10 text-sky text-[11px] font-bold rounded border border-sky/30 hover:bg-sky/20 transition-colors"
                        >
                          <Pencil size={12} />
                          <span>Plano Analítico</span>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          );
        })()}

        {/* A pauta de admissão é do exame, não de uma cadeira */}
        {section === "notas" && tipoPautaSel === "admissao" && (
          <div className="p-4 sm:p-5 space-y-5">
            <PautaAdmissaoDocente docente={autor} userId={autorId} />
          </div>
        )}

        {/* SECÇÃO: LANÇAR NOTAS */}
        {section === "notas" && tipoPautaSel !== "admissao" && (
          <div className="p-4 sm:p-5 space-y-5">
            {(!minhasCadeiras || minhasCadeiras.length === 0) && !souSuperAdmin ? (
              <div className="bg-white border border-navy-100 p-12 text-center">
                <ClipboardList size={36} className="mx-auto text-navy-900/30 mb-3" />
                <p className="text-sm md:text-base font-serif font-bold text-navy-900">
                  Sem cadeiras atribuídas
                </p>
                <p className="mt-1 text-sm text-navy-900/60">
                  Só pode lançar notas em cadeiras que lhe tenham sido atribuídas pela Gestão.
                </p>
              </div>
            ) : (
              <>
                <div className="-mx-4 sm:-mx-5 -mt-4 sm:-mt-5 bg-white border-b border-navy-100 !px-4 sm:!px-5 py-3 !pb-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <label className="block">
                      <span className="block text-xs font-bold text-navy-900 mb-1.5">Curso</span>
                      <Select className="esj-field" value={cadeiraNotaInfo?.curso ?? ""} onChange={(e) => {
                        const c = (minhasCadeiras ?? []).find((x) => x.curso === e.target.value);
                        if (c) setCadeiraNotaSel(`${c.curso}::${c.cadeiraCodigo}`);
                      }}>
                        {CURSOS_DOCENCIA.filter((c) => (minhasCadeiras ?? []).some((x) => x.curso === c.slug)).map((c) => (
                          <option key={c.slug} value={c.slug}>{c.titulo}</option>
                        ))}
                      </Select>
                    </label>
                    <label className="block">
                      <span className="block text-xs font-bold text-navy-900 mb-1.5">Cadeira</span>
                      <Select className="esj-field" value={cadeiraNotaSel} onChange={(e) => setCadeiraNotaSel(e.target.value)}>
                        {(minhasCadeiras ?? []).filter((c) => c.curso === cadeiraNotaInfo?.curso && c.semestre === cadeiraNotaInfo?.semestre).map((c) => (
                          <option key={c.id} value={`${c.curso}::${c.cadeiraCodigo}`}>{c.cadeiraNome}</option>
                        ))}
                      </Select>
                    </label>
                    <label className="block">
                      <span className="block text-xs font-bold text-navy-900 mb-1.5">Turma</span>
                      <Select className="esj-field" value={turmasNota.includes(turmaNota) ? turmaNota : turmasNota[0] ?? ""} onChange={(e) => setTurmaNota(e.target.value)}>
                        {turmasNota.map((t) => (
                          <option key={t} value={t}>Turma {t}</option>
                        ))}
                      </Select>
                    </label>
                    <label className="block">
                      <span className="block text-xs font-bold text-navy-900 mb-1.5">Semestre</span>
                      <Select
                        className="esj-field"
                        value={String(cadeiraNotaInfo?.semestre ?? "")}
                        onChange={(e) => {
                          const c = (minhasCadeiras ?? []).find((x) => x.curso === cadeiraNotaInfo?.curso && String(x.semestre) === e.target.value);
                          if (c) setCadeiraNotaSel(`${c.curso}::${c.cadeiraCodigo}`);
                        }}
                      >
                        {[...new Set((minhasCadeiras ?? []).filter((c) => c.curso === cadeiraNotaInfo?.curso && c.semestre).map((c) => c.semestre))].sort().map((n) => (
                          <option key={n} value={String(n)}>{n}º Semestre</option>
                        ))}
                      </Select>
                    </label>
                    <label className="block">
                      <span className="block text-xs font-bold text-navy-900 mb-1.5">Período</span>
                      <Select className="esj-field" value={regimeNotaSel} onChange={(e) => setRegimeNotaSel(e.target.value as "diurno" | "pos-laboral")}>
                        <option value="diurno">Laboral</option>
                        <option value="pos-laboral">Pós-laboral</option>
                      </Select>
                    </label>
                </div>

                {cadeiraNotaInfo && (
                  <PautaCadeira
                    curso={cadeiraNotaInfo.curso}
                    cadeiraCodigo={cadeiraNotaInfo.cadeiraCodigo}
                    cadeiraNome={cadeiraNotaInfo.cadeiraNome}
                    ano={cadeiraNotaInfo.ano}
                    semestre={cadeiraNotaInfo.semestre}
                    regime={regimeNotaSel}
                    turmaSel={turmaNota}
                    tipo={tipoPautaSel as "frequencia" | "semestral" | "exame_final"}
                    onTurmas={setTurmasNota}
                    userId={autorId}
                  />
                )}
              </>
            )}
          </div>
        )}

        {/* SECÇÃO: PUBLICAR NOVO MATERIAL */}
        {section === "partilhar" && (
          <div className="p-4 sm:p-5">
            <div className="bg-white border border-navy-100 rounded-lg p-6 md:p-8 shadow-sm space-y-6">
              <div>
                <h3 className="font-serif font-bold text-lg text-navy-900">
                  Formulário de Publicação
                </h3>
                <p className="text-xs text-navy-900/60 mt-1">
                  Selecione o curso, indique a cadeira e anexe o ficheiro (PDF, Word, Excel ou imagem) para disponibilizar aos estudantes.
                </p>
              </div>

              <form onSubmit={submeterPartilha} className="space-y-5">
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-navy-900 mb-1.5">
                      Curso *
                    </label>
                    <Select
                      value={curso}
                      onChange={(e) => {
                        setCurso(e.target.value as CursoDocenciaSlug);
                        setCadeiraForm("");
                      }}
                      className="w-full p-3 bg-white border border-navy-100 rounded text-sm text-navy-900 focus:outline-none focus:border-sky"
                    >
                      {cursosPermitidos.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {c.titulo}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-navy-900 mb-1.5">
                      Tipo de Material *
                    </label>
                    <Select
                      value={tipoForm}
                      onChange={(e) => setTipoForm(e.target.value as TipoMaterialDocencia)}
                      className="w-full p-3 bg-white border border-navy-100 rounded text-sm text-navy-900 focus:outline-none focus:border-sky"
                    >
                      {TIPOS_MATERIAL_DOCENCIA.filter((t) => t.id !== "pauta").map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-navy-900 mb-1.5">
                      Turma *
                    </label>
                    <Select
                      value={anoForm}
                      onChange={(e) => setAnoForm(Number(e.target.value))}
                      className="w-full p-3 bg-white border border-navy-100 rounded text-sm text-navy-900 focus:outline-none focus:border-sky"
                    >
                      <option value="1">1º Ano</option>
                      <option value="2">2º Ano</option>
                      <option value="3">3º Ano</option>
                      <option value="4">4º Ano</option>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-navy-900 mb-1.5">
                      Regime *
                    </label>
                    <Select
                      value={regimeForm}
                      onChange={(e) => setRegimeForm(e.target.value as "diurno" | "pos-laboral")}
                      className="w-full p-3 bg-white border border-navy-100 rounded text-sm text-navy-900 focus:outline-none focus:border-sky"
                    >
                      <option value="diurno">Laboral</option>
                      <option value="pos-laboral">Pós-Laboral</option>
                    </Select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-navy-900 mb-1.5">
                    Nome da Cadeira / Cursso *
                  </label>
                  {minhasCadeirasDoCurso.length > 0 ? (
                    <Select
                      required
                      value={cadeiraForm}
                      onChange={(e) => {
                        setCadeiraForm(e.target.value);
                        // a turma acompanha o ano da cadeira escolhida
                        const ano = minhasCadeirasDoCurso.find((c) => c.cadeiraNome === e.target.value)?.ano;
                        if (ano) setAnoForm(ano);
                      }}
                      className="w-full p-3 bg-white border border-navy-100 rounded text-sm text-navy-900 focus:outline-none focus:border-sky"
                    >
                      <option value="">— Selecione a cadeira —</option>
                      {minhasCadeirasDoCurso.map((c) => (
                        <option key={c.id} value={c.cadeiraNome}>
                          {c.cadeiraNome} ({c.cadeiraCodigo})
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <input
                      type="text"
                      required
                      placeholder="Ex: Teoria da Comunicação, Ética Jornalística…"
                      value={cadeiraForm}
                      onChange={(e) => setCadeiraForm(e.target.value)}
                      className="w-full p-3 bg-white border border-navy-100 rounded text-sm text-navy-900 focus:outline-none focus:border-sky"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-navy-900 mb-1.5">
                    {tipoForm === "link" ? "Nome do link *" : tipoForm === "livro" ? "Nome do livro *" : "Título do Material *"}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={tipoForm === "link" || tipoForm === "livro" ? "Ex: História Geral de África (UNESCO)" : "Ex: Guia de Estudo Cap. 3…"}
                    value={tituloForm}
                    onChange={(e) => setTituloForm(e.target.value)}
                    className="w-full p-3 bg-white border border-navy-100 rounded text-sm text-navy-900 focus:outline-none focus:border-sky"
                  />
                </div>

                {tipoForm === "link" ? (
                  <div>
                    <label className="block text-xs font-bold text-navy-900 mb-1.5">
                      Endereço do link (http:// ou https://) *
                    </label>
                    <input
                      type="url"
                      required
                      placeholder="Https://…"
                      value={linkForm}
                      onChange={(e) => setLinkForm(e.target.value)}
                      className="w-full p-3 bg-white border border-navy-100 rounded text-sm text-navy-900 focus:outline-none focus:border-sky"
                    />
                  </div>
                ) : (
                <>
                {tipoForm === "livro" && (
                  <div>
                    <label className="block text-xs font-bold text-navy-900 mb-1.5">
                      Link do livro (ou anexe o ficheiro)
                    </label>
                    <input
                      type="url"
                      placeholder="Https://…"
                      value={linkForm}
                      onChange={(e) => setLinkForm(e.target.value)}
                      className="w-full p-3 bg-white border border-navy-100 rounded text-sm text-navy-900 focus:outline-none focus:border-sky"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold text-navy-900 mb-1.5">
                    Ficheiro Anexo (PDF, Word, Excel, Imagem){tipoForm === "livro" ? "" : " *"}
                  </label>
                  <input
                    type="file"
                    required={tipoForm !== "livro"}
                    onChange={(e) => setFicheiroForm(e.target.files?.[0] ?? null)}
                    className="campo-ficheiro w-full bg-cream border border-navy-100 rounded text-xs text-navy-900 cursor-pointer"
                  />
                </div>
                </>
                )}

                <div className="pt-4 flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-2 bg-leaf hover:bg-crimson text-white text-xs font-bold px-6 py-3 rounded transition-colors disabled:opacity-50"
                  >
                    <Upload size={16} />
                    <span>{busy ? "A guardar…" : "Partilhar Material"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection("materiais")}
                    className="border border-navy-100 text-navy-900 text-xs font-semibold px-4 py-3 rounded hover:bg-cream transition-colors"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* SECÇÃO: GERIR FICHEIROS */}
        {section === "calendario" && (
          <div className="p-4 sm:p-5">
            <CalendarioAcademicoGestao soLeitura />
          </div>
        )}

        {section === "gerir" && (
          <div className="p-4 sm:p-5 space-y-6">
            <div className="bg-white border border-navy-100 rounded-lg p-6 shadow-sm">
              <div className="mb-3 flex min-h-[30px] flex-wrap items-center justify-between gap-3">
                <h3 className="font-serif font-bold text-lg text-navy-900">
                Todos os Ficheiros Partilhados ({materiais?.length ?? 0})
              </h3>
                {marcados.length > 0 && (
                  <div className="flex items-center gap-3 text-xs text-navy-900">
                    <span>{marcados.length} seleccionado(s)</span>
                    <button type="button" onClick={() => { const lista = (materiais ?? []).filter((m) => marcados.includes(m.id)); abrirPartilha(lista[0]); setAPartilhar(lista); }} className="inline-flex h-[30px] items-center gap-1.5 border border-navy-100 px-3 font-bold text-leaf hover:border-leaf"><Share2 size={14} /> Partilhar</button>
                    <button type="button" onClick={eliminarMarcados} className="inline-flex h-[30px] items-center gap-1.5 border border-navy-100 px-3 font-bold text-crimson hover:border-crimson"><Trash2 size={14} /> Eliminar</button>
                  </div>
                )}
              </div>

              {!materiais || materiais.length === 0 ? (
                <p className="text-sm text-navy-900/60">Ainda não foram publicados ficheiros.</p>
              ) : (
                <div className="overflow-x-auto">
                  <div className="min-w-[900px] border border-navy-100 divide-y divide-navy-100">
                    <div className="grid w-full grid-cols-[24px_minmax(0,2.2fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_110px_110px_78px] h-10 lista-titulos items-center gap-4 bg-cream px-3 text-sm font-bold text-navy-900/70">
                      <input
                        type="checkbox"
                        aria-label="Seleccionar todos desta página"
                        checked={materiais.slice(inicioGerir, inicioGerir + 20).every((m) => marcados.includes(m.id))}
                        onChange={(e) => {
                          const daPagina = materiais.slice(inicioGerir, inicioGerir + 20).map((m) => m.id);
                          setMarcados((ids) => (e.target.checked ? [...new Set([...ids, ...daPagina])] : ids.filter((id) => !daPagina.includes(id))));
                        }}
                      />
                      <span>Título</span>
                      <span>Curso</span>
                      <span>Cadeira</span>
                      <span className="whitespace-nowrap">Tipo</span>
                      <span className="whitespace-nowrap text-center">Partilhado por</span>
                      <span className="text-right">Acções</span>
                    </div>
                    {materiais.slice(inicioGerir, inicioGerir + 20).map((m, i) => (
                      <div
                        key={m.id}
                        className={`grid w-full grid-cols-[24px_minmax(0,2.2fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_110px_110px_78px] h-10 items-center gap-4 px-3 text-xs text-navy-900 ${i % 2 ? "bg-cream/60" : "bg-white"}`}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Seleccionar ${m.titulo}`}
                          checked={marcados.includes(m.id)}
                          onChange={(e) => setMarcados((ids) => (e.target.checked ? [...ids, m.id] : ids.filter((id) => id !== m.id)))}
                        />
                        <span className="truncate font-semibold" title={m.titulo}>{m.titulo}</span>
                        <span className="truncate text-[10px] text-navy-900/70">{m.curso.toUpperCase()}</span>
                        <span className="truncate text-navy-900/70" title={m.cadeira}>{m.cadeira}</span>
                        <span className="w-fit whitespace-nowrap bg-sky/10 px-2 py-0.5 text-[10px] font-bold text-sky">{labelTipoMaterial(m.tipo)}</span>
                        <span className="truncate text-center text-navy-900/70" title={[m.autor || "Docente", m.ano && `${m.ano}º Ano`, m.regime && (m.regime === "diurno" ? "Laboral" : "Pós-Laboral")].filter(Boolean).join(" · ")}>
                          {m.autor || "Docente"}
                          {(m.ano || m.regime) && ` · ${[m.ano && `${m.ano}º Ano`, m.regime && (m.regime === "diurno" ? "Laboral" : "Pós-Laboral")].filter(Boolean).join(" · ")}`}
                        </span>
                        <span className="-mr-1.5 flex justify-end">
                          <button type="button" onClick={() => abrirMaterial(m)} title="Ver" aria-label="Ver" className="inline-flex h-[30px] w-[30px] items-center justify-center text-sky hover:bg-sky/10 rounded"><Eye size={16} /></button>
                          <button type="button" onClick={() => abrirPartilha(m)} title="Partilhar" aria-label="Partilhar" className="inline-flex h-[30px] w-[30px] items-center justify-center text-leaf hover:bg-leaf/10 rounded"><Share2 size={16} /></button>
                          <button type="button" onClick={() => eliminarMaterial(m)} title="Eliminar" aria-label="Eliminar" className="inline-flex h-[30px] w-[30px] items-center justify-center text-crimson hover:bg-crimson/10 rounded"><Trash2 size={16} /></button>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {paginasGerir > 1 && (
                <div className="mt-3 flex items-center justify-end gap-3 text-xs text-navy-900">
                  <button type="button" disabled={paginaActualGerir === 1} onClick={() => setPaginaGerir(paginaActualGerir - 1)} className="h-[30px] border border-navy-100 px-3 font-bold hover:border-sky disabled:opacity-40 disabled:hover:border-navy-100">Anterior</button>
                  <span>Página {paginaActualGerir} de {paginasGerir}</span>
                  <button type="button" disabled={paginaActualGerir === paginasGerir} onClick={() => setPaginaGerir(paginaActualGerir + 1)} className="h-[30px] border border-navy-100 px-3 font-bold hover:border-sky disabled:opacity-40 disabled:hover:border-navy-100">Seguinte</button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Leitor de Documentos Fullscreen Modal */}
        {ler && (
          <div
            className="fixed inset-0 z-[200] bg-white flex flex-col"
            role="dialog"
            aria-modal="true"
            aria-label={ler.titulo}
          >
            <div className="bg-navy-900 text-white px-6 py-3 flex items-center justify-between">
              <span className="font-serif font-bold text-sm">{ler.titulo}</span>
              <button
                type="button"
                onClick={() => setLer(null)}
                className="text-white/70 hover:text-white flex items-center gap-1 text-xs font-semibold"
              >
                <X size={16} />
                <span>Fechar Leitor</span>
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <LeitorDocumento
                url={ler.ficheiro}
                title={ler.titulo}
                modo="modal"
                onClose={() => setLer(null)}
              />
            </div>
          </div>
        )}

        {aPartilhar && (
          <div
            className="fixed inset-0 z-[190] flex items-center justify-center p-4 bg-navy-900/40"
            role="dialog"
            aria-modal="true"
            aria-label="Partilhar material"
            onKeyDown={(e) => e.key === "Escape" && setAPartilhar(null)}
          >
            <form onSubmit={confirmarPartilha} className="bg-white border border-navy-100 shadow-lg w-full max-w-sm p-3 space-y-3">
              <div className="-mx-3 -mt-3 !mb-5 px-3 py-3 bg-cream/70 border-b border-navy-100">
                <h3 className="font-serif font-bold leading-tight text-navy-900">Partilhar material</h3>
                <p className="leading-tight text-xs text-navy-900/70">{aPartilhar.length > 1 ? `${aPartilhar.length} documentos` : aPartilhar[0].titulo}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-navy-900 mb-1.5">Turma</label>
                  <Select
                    value={anoDestino}
                    onChange={(e) => { setAnoDestino(Number(e.target.value)); setAvisoDestino(""); }}
                    aria-label="Turma"
                    className="w-full p-3 bg-white border border-navy-100 rounded text-sm text-navy-900 focus:outline-none focus:border-sky"
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>{n}º Ano</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-navy-900 mb-1.5">Regime</label>
                  <Select
                    value={regimeDestino}
                    onChange={(e) => { setRegimeDestino(e.target.value as "diurno" | "pos-laboral"); setAvisoDestino(""); }}
                    aria-label="Regime"
                    className="w-full p-3 bg-white border border-navy-100 rounded text-sm text-navy-900 focus:outline-none focus:border-sky"
                  >
                    <option value="diurno">Laboral</option>
                    <option value="pos-laboral">Pós-Laboral</option>
                  </Select>
                </div>
              </div>
              {avisoDestino && <p className="text-xs font-bold text-crimson" role="alert">{avisoDestino}</p>}
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setAPartilhar(null)} className="border border-navy-100 text-navy-900 text-xs font-semibold px-4 py-2.5 rounded hover:bg-cream">
                  Cancelar
                </button>
                <button type="submit" disabled={busy} className="bg-leaf hover:bg-crimson text-white text-xs font-bold px-4 py-2.5 rounded disabled:opacity-50">
                  {busy ? "A partilhar…" : "Partilhar"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Modal de Edição de Plano Analítico */}
        {modalPlanoAberto && cadeiraEditando && (
          <div
            className={`fixed inset-0 z-[190] flex items-center justify-center p-4 bg-navy-900/40 ${isSidebarCollapsed ? "lg:pl-24" : "lg:pl-[calc(var(--lateral)+16px)]"}`}
            style={{ "--lateral": `${largura}px` } as React.CSSProperties}
            role="dialog"
            aria-modal="true"
            aria-label="Plano analítico"
            onKeyDown={(e) => e.key === "Escape" && setModalPlanoAberto(false)}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void guardarPlanoAnalitico();
              }}
              className="bg-white border border-navy-100 shadow-lg w-full max-w-md p-3 space-y-3"
            >
              <div className="-mx-3 -mt-3 !mb-5 px-3 py-3 bg-cream/70 border-b border-navy-100">
                <h3 className="font-serif font-bold leading-tight text-navy-900">Plano analítico</h3>
                <p className="leading-tight text-xs text-navy-900/70">{cadeiraEditando.cadeiraNome}</p>
              </div>
              <div>
                <label htmlFor="plano-titulo" className="block text-xs font-bold text-navy-900 mb-1">Título</label>
                <input id="plano-titulo" type="text" value={planoTitulo} onChange={(e) => setPlanoTitulo(e.target.value)} className="esj-field w-full !text-xs" />
              </div>
              <div>
                <label htmlFor="plano-pdf" className="block text-xs font-bold text-navy-900 mb-1">Ficheiro PDF</label>
                <input id="plano-pdf" type="file" accept="application/pdf" onChange={(e) => setPlanoFicheiro(e.target.files?.[0] ?? null)} className="campo-ficheiro w-full border border-navy-100 bg-white rounded text-xs text-navy-900 cursor-pointer" />
              </div>
              {toast && <p className="text-xs font-bold text-crimson" role="alert">{toast}</p>}
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setModalPlanoAberto(false)} className="border border-navy-100 text-navy-900 text-xs font-semibold px-4 py-2.5 rounded hover:bg-cream">
                  Cancelar
                </button>
                <button type="submit" disabled={guardandoPlano} className="bg-leaf hover:bg-crimson text-white text-xs font-bold px-4 py-2.5 rounded disabled:opacity-50">
                  {guardandoPlano ? "A enviar…" : "Enviar Plano"}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
