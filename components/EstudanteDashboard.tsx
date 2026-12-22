"use client";

import useLarguraLateral from "@/components/useLarguraLateral";

import MenuUtilizador from "@/components/MenuUtilizador";

import { voltarSeImpersonar } from "@/lib/impersonar-cliente";
import { classificacao, mediaFinal } from "@/lib/admissao";
import Image from "next/image";
import Link from "next/link";
import { Fragment, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  Lock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  Save,
  Search,
  Settings,
  ShieldCheck,
  User,
  UserCheck,
  KeyRound,
  Wallet,
  X,
} from "lucide-react";
import Propinas from "@/components/estudante/Propinas";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import {
  CURSOS_DOCENCIA,
  labelTipoMaterial,
  listMateriaisDocencia,
  type CursoDocenciaSlug,
  type MaterialDocencia,
  type TipoMaterialDocencia,
} from "@/lib/docencia";
import {
  readCalendarioDetalhado,
  loadCalendarioDetalhado,
  labelCategoriaCalendario,
  type CalendarioAcademicoAnual,
} from "@/lib/calendario-detalhado";
import { getCurriculoPorCurso, type RegimeCurso } from "@/lib/curriculo";
import { comCodigosActuais, listarCadeirasOverrides, type CadeiraOverride } from "@/lib/docencia-cadeiras";
import { exportarEpautaPDF, montarEpauta } from "@/lib/epauta";
import MinutasEstudante from "@/components/MinutasEstudante";
import {
  listarMinhasNotas,
  resumoNotaParaEstudante,
  type NotaEstudante,
} from "@/lib/notas";
import { obterMinhaTurma, pedirLigacaoDaConta, type EstadoLigacao } from "@/lib/turma";
import { slugify } from "@/lib/cms";
import { separarNome } from "@/lib/admissao";
import { prazoPassou } from "@/lib/prazo-propinas";
import { getPerfilActual, savePerfilActual, clearPerfilActual, type PerfilUtilizador } from "@/lib/auth-perfil";
import { getSituacaoEstudante } from "@/lib/cms";
import LeitorDocumento from "@/components/LeitorDocumento";
import Select from "@/components/Select";
import { fotoParaEnvio } from "@/lib/foto-perfil";

type Section =
  | "conta"
  | "configuracoes"
  | "materiais"
  | "curso-jornalismo"
  | "curso-publicidade"
  | "curso-rp"
  | "curso-bd"
  | "cadeiras"
  | "pautas"
  | "propinas"
  | "calendario"
  | "doc-minutas"
  | "doc-requerimentos";

export default function EstudanteDashboard({
  initialSection = "conta",
}: {
  initialSection?: Section;
}) {
  const [section, setSection] = useState<Section>(initialSection);
  // «?minuta=…» vem do botão «Enviar pelo painel» da página pública
  const [minutaPedida, setMinutaPedida] = useState("");
  useEffect(() => {
    const m = new URLSearchParams(window.location.search).get("minuta");
    if (!m) return;
    setMinutaPedida(m);
    setSection("doc-minutas");
  }, []);
  const [perfil, setPerfil] = useState<PerfilUtilizador | null>(null);
  const [estadoLigacao, setEstadoLigacao] = useState<EstadoLigacao>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const { aside, largura, aArrastar, alca } = useLarguraLateral("esj-estudante-lateral", isSidebarCollapsed);

  // Estados dos menus sanfona
  const [menuContaAberto, setMenuContaAberto] = useState(false);
  const [menuMateriaisAberto, setMenuMateriaisAberto] = useState(true);
  const [menuDocumentosAberto, setMenuDocumentosAberto] = useState(false);

  // Lista de materiais
  const [materiais, setMateriais] = useState<MaterialDocencia[] | null>(null);
  const [loading, setLoading] = useState(true);

  // Filtros do estudante
  const [curso, setCurso] = useState<CursoDocenciaSlug>("jornalismo");
  const [regime, setRegime] = useState<RegimeCurso>("diurno");
  const [termoBusca, setTermoBusca] = useState("");
  const [cadeiraFiltro, setCadeiraFiltro] = useState("");
  const [anoFrequencia, setAnoFrequencia] = useState<1 | 2 | 3 | 4>(1);
  const [filtroTipo, setFiltroTipo] = useState<"todos" | TipoMaterialDocencia>("todos");
  const [anoSelecionado, setAnoSelecionado] = useState<1 | 2 | 3 | 4>(1);
  const [semestreSelecionado, setSemestreSelecionado] = useState<number>(1);
  const [cadeirasExpandidas, setCadeirasExpandidas] = useState<Record<string, boolean>>({});
  const [ler, setLer] = useState<MaterialDocencia | null>(null);

  // Notas reais lançadas pelos docentes (substituem o histórico estático quando existem)
  const [minhasNotas, setMinhasNotas] = useState<NotaEstudante[] | null>(null);

  const [admissao, setAdmissao] = useState<{ portugues: number; historia: number } | null>(null);

  // Pauta eletrónica: cadeira selecionada e respetivos resultados reais
  const [cadeiraPautaCodigo, setCadeiraPautaCodigo] = useState("");
  const [pautaCadeiraAtual, setPautaCadeiraAtual] = useState<NotaEstudante[] | null>(null);
  const [carregandoPauta, setCarregandoPauta] = useState(false);

  // Estados para as Configurações da Conta
  const [nomeForm, setNomeForm] = useState("");
  const [emailForm, setEmailForm] = useState("");
  const [telefoneForm, setTelefoneForm] = useState("");
  const [biForm, setBiForm] = useState("");
  const [enderecoForm, setEnderecoForm] = useState("");
  const [emergenciaNomeForm, setEmergenciaNomeForm] = useState("");
  const [emergenciaTelefoneForm, setEmergenciaTelefoneForm] = useState("");

  const [senhaAtualForm, setSenhaAtualForm] = useState("");
  const [novaSenhaForm, setNovaSenhaForm] = useState("");
  const [confirmarSenhaForm, setConfirmarSenhaForm] = useState("");
  const [verSenha, setVerSenha] = useState({ atual: false, nova: false, confirmar: false });

  const [sucessoConfig, setSucessoConfig] = useState<string | null>(null);
  const [erroConfig, setErroConfig] = useState<string | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(false);

  // Calendário (partilhado com a gestão)
  const [calendario, setCalendario] = useState<CalendarioAcademicoAnual>(() => readCalendarioDetalhado());

  const guardarConsulta = (ano: number, semestre: number) => {
    try {
      if (perfil?.id) localStorage.setItem(`esj-consulta-${perfil.id}`, JSON.stringify({ ano, semestre }));
    } catch {
      /* armazenamento indisponível */
    }
  };

  // Calcula o semestre académico actual com base na data real do sistema
  // Calendário ESJ: 1º Sem (Fev–Jul) · 2º Sem (Ago–Jan)
  const getSemestreActual = (): string => {
    const agora = new Date();
    const mes = agora.getMonth() + 1; // 1=Jan … 12=Dez
    const ano = agora.getFullYear();
    // Agosto a Dezembro → 2º Semestre do ano em curso
    // Janeiro             → 2º Semestre do ano anterior
    // Fevereiro a Julho   → 1º Semestre do ano em curso
    if (mes >= 8) {
      return `2º Semestre · Ano Lectivo ${ano}`;
    } else if (mes === 1) {
      return `2º Semestre · Ano Lectivo ${ano - 1}`;
    } else {
      return `1º Semestre · Ano Lectivo ${ano}`;
    }
  };
  const semestreActual = getSemestreActual();

  useEffect(() => {
    // O perfil guardado no navegador pode ser de outra conta: só se usa quando é o desta sessão
    const guardado = getPerfilActual();

    void loadCalendarioDetalhado().then(setCalendario);

    const supabase = createBrowserSupabase();
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const refrescarNotas = () => {
      if (cancelled) return;
      listarMinhasNotas()
        .then(setMinhasNotas)
        .catch(() => setMinhasNotas([]));
    };

    void supabase.auth.getUser().then(async ({ data }) => {
      const user = data.user;
      if (!user?.email || cancelled) return;
      const perfilGuardado = guardado && guardado.tipo === "estudante" && guardado.id === user.id ? guardado : null;
      if (perfilGuardado) {
        setPerfil(perfilGuardado);
        if (perfilGuardado.curso) setCurso(perfilGuardado.curso);
        if (perfilGuardado.regime) setRegime(perfilGuardado.regime);
      }

      const meta = user.user_metadata ?? {};
      const numeroAprovado = user.app_metadata?.esj_numero_estudante;
      if (!numeroAprovado) {
        void pedirLigacaoDaConta(meta).then((estado) => !cancelled && setEstadoLigacao(estado));
      } else {
        // Aprovado depois de ter entrado: a sessão antiga ainda não o sabe.
        const { data: actual } = await supabase.auth.getSession();
        if (actual.session?.user.app_metadata?.esj_numero_estudante !== numeroAprovado) {
          await supabase.auth.refreshSession();
        }
      }
      const nomeReal: string =
        meta.full_name ||
        meta.nome ||
        meta.name ||
        user.email.split("@")[0].replace(/[._-]/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase());

      const numEstudante: string =
        numeroAprovado ||
        meta.numero_estudante ||
        meta.numeroEstudante ||
        perfilGuardado?.numeroEstudante ||
        "";

      let cursoReal = (meta.curso as CursoDocenciaSlug) || perfilGuardado?.curso || "jornalismo";
      let regimeReal = (meta.regime as RegimeCurso) || perfilGuardado?.regime || "diurno";
      let anoTurma: 1 | 2 | 3 | 4 = 1;

      if (numEstudante) {
        try {
          const turma = await obterMinhaTurma(numEstudante);
          if (turma?.curso) cursoReal = turma.curso;
          if (turma?.regime) regimeReal = turma.regime;
          if (turma?.ano && turma.ano >= 1 && turma.ano <= 4) {
            anoTurma = turma.ano as 1 | 2 | 3 | 4;
            setAnoSelecionado(anoTurma);
            setAnoFrequencia(anoTurma);
          }
          if (turma?.candidaturaProtocolo) {
            const { data: exame } = await supabase
              .from("pauta_admissao")
              .select("nota_portugues, nota_historia")
              .eq("candidatura_protocolo", turma.candidaturaProtocolo)
              .eq("publicado", true)
              .maybeSingle();
            if (exame && !cancelled) {
              setAdmissao({ portugues: Number(exame.nota_portugues), historia: Number(exame.nota_historia) });
            }
          }
        } catch {
          /* tabela em falta — mantém metadata */
        }
      }

      if (cancelled) return;

      // A última consulta do estudante vale mais do que o ano da turma e o 1º semestre
      try {
        const c = JSON.parse(localStorage.getItem(`esj-consulta-${user.id}`) || "null");
        if ([1, 2, 3, 4].includes(c?.ano)) setAnoSelecionado(c.ano);
        if ([0, 1, 2].includes(c?.semestre)) setSemestreSelecionado(c.semestre);
      } catch {
        /* armazenamento indisponível */
      }

      const perfilActualizado: PerfilUtilizador = {
        id: user.id,
        email: user.email,
        nome: nomeReal,
        tipo: "estudante",
        numeroEstudante: numEstudante || undefined,
        curso: cursoReal,
        regime: regimeReal,
        anoLectivo: meta.anoLectivo || "2026",
        regularizado: meta.regularizado ?? perfilGuardado?.regularizado,
        avatar_url: meta.esj_foto || meta.avatar_url || meta.picture || perfilGuardado?.avatar_url,
      };

      savePerfilActual(perfilActualizado);
      setPerfil(perfilActualizado);
      setCurso(cursoReal);
      setRegime(regimeReal);

      if (numEstudante) {
        void getSituacaoEstudante(numEstudante)
          .then((situacao) => {
            if (cancelled) return;
            const regularizadoReal = situacao ? situacao.regularizado : true;
            setPerfil((actual) =>
              actual ? { ...actual, regularizado: regularizadoReal } : actual
            );
            savePerfilActual({ ...perfilActualizado, regularizado: regularizadoReal });
          })
          .catch(() => {});
      }

      // Nome único + limpar canais antigos: o React Strict Mode remonta o
      // efeito e reutilizar o mesmo tópico já subscrito rebenta o .on().
      const prefixo = `notas-estudante-${user.id}`;
      for (const existente of supabase.getChannels()) {
        if (existente.topic.includes(prefixo)) {
          await supabase.removeChannel(existente);
        }
      }
      if (cancelled) return;

      const ch = supabase.channel(`${prefixo}-${Date.now()}`);
      ch.on(
        "postgres_changes",
        {
          event: "*",
          schema: "esj",
          table: "estudantes_notas",
          filter: `estudante_id=eq.${user.id}`,
        },
        () => refrescarNotas()
      );
      channel = ch;
      ch.subscribe();
    });

    setLoading(true);
    listMateriaisDocencia()
      .then((rows) => setMateriais(rows ?? []))
      .catch(() => setMateriais([]))
      .finally(() => setLoading(false));

    refrescarNotas();

    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (perfil) {
      if (!nomeForm) setNomeForm(perfil.nome || "");
      if (!emailForm) setEmailForm(perfil.email || "");
      if (!telefoneForm && (perfil as any).telefone) setTelefoneForm((perfil as any).telefone);
      if (!biForm && (perfil as any).bi) setBiForm((perfil as any).bi);
      if (!enderecoForm && (perfil as any).endereco) setEnderecoForm((perfil as any).endereco);
      if (!emergenciaNomeForm && (perfil as any).emergenciaNome) setEmergenciaNomeForm((perfil as any).emergenciaNome);
      if (!emergenciaTelefoneForm && (perfil as any).emergenciaTelefone) setEmergenciaTelefoneForm((perfil as any).emergenciaTelefone);
    }
  }, [perfil]);

  const carregarFoto = async (ficheiro?: File) => {
    if (!ficheiro || !perfil) return;
    setErroConfig(null);
    setSucessoConfig(null);
    try {
      const resposta = await fetch("/api/foto-perfil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ foto: await fotoParaEnvio(ficheiro) }),
      });
      const corpo = await resposta.json().catch(() => ({}));
      if (!resposta.ok) throw new Error(corpo.error || "Não foi possível guardar a foto.");
      const novo = { ...perfil, avatar_url: corpo.url as string };
      savePerfilActual(novo);
      setPerfil(novo);
      setSucessoConfig("Fotografia actualizada com sucesso!");
    } catch (err) {
      setErroConfig(err instanceof Error ? err.message : "Não foi possível guardar a foto.");
    }
  };

  const handleGuardarDadosPessoais = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroConfig(null);
    setSucessoConfig(null);

    // Validação dos campos
    if (!nomeForm.trim()) {
      setErroConfig("O nome é obrigatório.");
      return;
    }
    if (!emailForm.trim()) {
      setErroConfig("O email é obrigatório.");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailForm)) {
      setErroConfig("Por favor insira um email válido.");
      return;
    }
    if (telefoneForm && telefoneForm.trim() && !/^\+?\d{9,15}$/.test(telefoneForm.replace(/\s/g, ""))) {
      setErroConfig("Por favor insira um número de telefone válido (9-15 dígitos).");
      return;
    }
    if (biForm && biForm.trim() && biForm.trim().length < 6) {
      setErroConfig("O número de BI deve ter pelo menos 6 caracteres.");
      return;
    }
    if (emergenciaTelefoneForm && emergenciaTelefoneForm.trim() && !/^\+?\d{9,15}$/.test(emergenciaTelefoneForm.replace(/\s/g, ""))) {
      setErroConfig("Por favor insira um número de telefone de emergência válido (9-15 dígitos).");
      return;
    }

    setLoadingConfig(true);

    try {
      const perfilAtualizado: PerfilUtilizador = {
        ...perfil,
        tipo: "estudante",
        nome: nomeForm.trim(),
        email: emailForm.trim().toLowerCase(),
        numeroEstudante: perfil?.numeroEstudante || "",
        curso: perfil?.curso || curso,
        regime: perfil?.regime || regime,
        regularizado: perfil?.regularizado !== false,
        avatar_url: perfil?.avatar_url,
        ...(telefoneForm && { telefone: telefoneForm.trim() }),
        ...(biForm && { bi: biForm.trim() }),
        ...(enderecoForm && { endereco: enderecoForm.trim() }),
        ...(emergenciaNomeForm && { emergenciaNome: emergenciaNomeForm.trim() }),
        ...(emergenciaTelefoneForm && { emergenciaTelefone: emergenciaTelefoneForm.trim() }),
      } as PerfilUtilizador;

      savePerfilActual(perfilAtualizado);
      setPerfil(perfilAtualizado);

      const supabase = createBrowserSupabase();
      if (supabase) {
        await supabase.auth.updateUser({
          email: emailForm.trim().toLowerCase() !== perfil?.email ? emailForm.trim().toLowerCase() : undefined,
          data: {
            full_name: nomeForm.trim(),
            nome: nomeForm.trim(),
            telefone: telefoneForm ? telefoneForm.trim() : undefined,
            bi: biForm ? biForm.trim() : undefined,
            endereco: enderecoForm ? enderecoForm.trim() : undefined,
            emergencia_nome: emergenciaNomeForm ? emergenciaNomeForm.trim() : undefined,
            emergencia_telefone: emergenciaTelefoneForm ? emergenciaTelefoneForm.trim() : undefined,
          },
        });
      }

      setSucessoConfig("Informações pessoais e de contacto atualizadas com sucesso!");
    } catch (err: any) {
      console.error(err);
      setErroConfig(err?.message || "Erro ao guardar alterações do perfil.");
    } finally {
      setLoadingConfig(false);
    }
  };

  const handleAlterarPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroConfig(null);
    setSucessoConfig(null);

    // Validação dos campos
    if (!senhaAtualForm.trim()) {
      setErroConfig("Por favor insira a palavra-passe atual.");
      return;
    }
    if (!novaSenhaForm.trim()) {
      setErroConfig("Por favor insira a nova palavra-passe.");
      return;
    }
    if (novaSenhaForm.length < 6) {
      setErroConfig("A nova palavra-passe deve ter pelo menos 6 caracteres.");
      return;
    }
    if (!confirmarSenhaForm.trim()) {
      setErroConfig("Por favor confirme a nova palavra-passe.");
      return;
    }
    if (novaSenhaForm !== confirmarSenhaForm) {
      setErroConfig("A nova palavra-passe e a confirmação não coincidem.");
      return;
    }
    if (senhaAtualForm === novaSenhaForm) {
      setErroConfig("A nova palavra-passe deve ser diferente da atual.");
      return;
    }

    setLoadingConfig(true);

    try {
      const supabase = createBrowserSupabase();
      if (supabase) {
        const { error } = await supabase.auth.updateUser({
          password: novaSenhaForm,
        });

        if (error) {
          throw new Error(error.message);
        }
      }

      setSenhaAtualForm("");
      setNovaSenhaForm("");
      setConfirmarSenhaForm("");
      setSucessoConfig("Palavra-passe alterada com sucesso!");
    } catch (err: any) {
      console.error(err);
      setErroConfig(err?.message || "Não foi possível atualizar a palavra-passe. Certifique-se de estar autenticado.");
    } finally {
      setLoadingConfig(false);
    }
  };


  useEffect(() => {
    if (!ler) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [ler]);

  // Os números das cadeiras podem ter mudado desde o plano fixo.
  const [codigos, setCodigos] = useState<CadeiraOverride[]>([]);
  useEffect(() => {
    void listarCadeirasOverrides().then(({ overrides }) => setCodigos(overrides));
  }, []);

  const cadeirasCurriculo = useMemo(
    () => comCodigosActuais(getCurriculoPorCurso(curso, regime), codigos, curso),
    [curso, regime, codigos]
  );

  // Selecciona automaticamente a primeira cadeira do curso para a Pauta Eletrónica
  useEffect(() => {
    if (cadeirasCurriculo.length === 0) {
      setCadeiraPautaCodigo("");
      return;
    }
    if (!cadeirasCurriculo.some((c) => c.codigo === cadeiraPautaCodigo)) {
      setCadeiraPautaCodigo(cadeirasCurriculo[0].codigo);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cadeirasCurriculo]);

  const cadeiraPautaInfo = useMemo(
    () => cadeirasCurriculo.find((c) => c.codigo === cadeiraPautaCodigo) || null,
    [cadeirasCurriculo, cadeiraPautaCodigo]
  );

  // Pós-laboral com mensalidades por regularizar; no laboral, só depois do dia 15 (fim do prazo de pagamento)
  const numeroProprio = perfil?.numeroEstudante;
  const bloqueioDivida = prazoPassou(regime) && perfil?.regularizado === false;
  // Com dívida o estudante não vê nota nenhuma: nem frequência, nem finais, nem admissão
  const notasVisiveis = bloqueioDivida ? [] : minhasNotas ?? [];

  useEffect(() => {
    if (!cadeiraPautaInfo || bloqueioDivida) {
      setPautaCadeiraAtual(null);
      return;
    }
    setCarregandoPauta(true);
    // Pela rota: traz a frequência antes da aprovação e esconde as notas dos devedores
    fetch("/api/pauta-final", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ curso, regime, frequencia: true }),
    })
      .then(async (res) => (res.ok ? ((await res.json()).linhas as NotaEstudante[]) : []))
      // No painel o estudante só vê as suas notas; a pauta geral está só nas pautas finais
      .then((linhas) =>
        setPautaCadeiraAtual(
          linhas.filter((l) => l.cadeiraCodigo === cadeiraPautaInfo.codigo && l.numeroEstudante.toUpperCase() === (numeroProprio || "").toUpperCase())
        )
      )
      .catch(() => setPautaCadeiraAtual([]))
      .finally(() => setCarregandoPauta(false));
  }, [curso, regime, cadeiraPautaInfo, bloqueioDivida, numeroProprio]);

  // O que o docente partilhou com a turma do estudante aparece mesmo que a cadeira seja de outro ano
  const paraMim = (m: MaterialDocencia) => m.curso === curso && (!m.regime || m.regime === regime) && (!m.ano || m.ano === anoFrequencia);
  const partilhadas = (materiais ?? []).filter((m) => m.ano && paraMim(m)).map((m) => m.cadeiraSlug);
  const cadeirasDaLista = cadeirasCurriculo.filter((c) => c.ano === anoFrequencia || partilhadas.includes(slugify(c.nome)));
  const slugsDoAno = cadeirasDaLista.map((c) => slugify(c.nome));
  const cadeiraActiva = slugsDoAno.includes(cadeiraFiltro)
    ? cadeiraFiltro
    : slugsDoAno.find((slug) => (materiais ?? []).some((m) => paraMim(m) && m.cadeiraSlug === slug)) ?? slugsDoAno[0] ?? "";

  const materiaisFiltrados = useMemo(() => {
    let lista = (materiais ?? []).filter((m) => m.curso === curso);
    lista = lista.filter((m) => m.cadeiraSlug === cadeiraActiva && paraMim(m));
    if (filtroTipo !== "todos") {
      lista = lista.filter((m) => m.tipo === filtroTipo);
    }
    if (!termoBusca.trim()) return lista;
    const q = termoBusca.toLowerCase();
    return lista.filter(
      (m) =>
        m.titulo.toLowerCase().includes(q) ||
        m.cadeira.toLowerCase().includes(q) ||
        (m.autor && m.autor.toLowerCase().includes(q))
    );
  }, [materiais, curso, filtroTipo, termoBusca, cadeiraActiva, regime, anoFrequencia]);

  const sair = async () => {
    if (await voltarSeImpersonar()) return;
    clearPerfilActual();
    try {
      const supabase = createBrowserSupabase();
      await supabase.auth.signOut();
    } catch {
      /* ignore */
    }
    window.location.href = "/";
  };

  const selecionarCursoMenu = (cSlug: CursoDocenciaSlug, sec: Section) => {
    setCurso(cSlug);
    setSection(sec);
    setIsMobileMenuOpen(false);
  };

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
            Portal do Estudante
          </span>
        </span>
        <button
          type="button"
          onClick={() => setIsMobileMenuOpen((v) => !v)}
          className="p-2 text-white/80 hover:text-white"
        >
          {isMobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </header>

      {/* Overlay Mobile */}
      {isMobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/60 z-[70]"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar de Navegação para Estudantes */}
      <aside
        ref={aside}
        style={{ "--lateral": `${largura}px` } as React.CSSProperties}
        className={`lateral-portal fixed inset-y-0 left-0 z-[80] lg:z-30 lg:sticky lg:top-0 lg:h-screen lg:self-start bg-navy-900 text-white border-r border-white/10 shrink-0 flex flex-col transition-all duration-300 transform ${aArrastar ? "!transition-none select-none" : ""} ${isSidebarCollapsed ? "lg:w-20" : "lg:w-[var(--lateral)]"
          } ${isMobileMenuOpen ? "translate-x-0 w-[260px]" : "-translate-x-full lg:translate-x-0"}`}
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
                Portal do Estudante
              </h1>
              <p className="text-[11px] text-white/50 truncate">Escola Superior de Jornalismo</p>
            </div>
          )}
        </div>

        {/* Navegação Principal */}
        <nav className="flex-1 pb-4 overflow-y-auto">
          {/* DASHBOARD & Situação Académica */}
          <button
            type="button"
            onClick={() => {
              setSection("conta");
              setIsMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 ${isSidebarCollapsed ? "lg:justify-center lg:px-0 px-5" : "px-5"} py-2.5 text-sm leading-snug text-left transition-colors ${section === "conta"
              ? "relative bg-sky/10 text-sky-300 font-bold border-l-2 border-transparent before:absolute before:inset-y-0 before:-left-0.5 before:w-1.5 before:rounded-r-md before:bg-sky-300"
              : "text-white/70 hover:bg-white/5 hover:text-white border-l-2 border-transparent"
              }`}
          >
            <UserCheck size={21} className="shrink-0" />
            {!isSidebarCollapsed && <span>DASHBOARD</span>}
          </button>

          {/* Material de Estudo */}
          <button
            type="button"
            onClick={() => {
              setSection("materiais");
              setIsMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 ${isSidebarCollapsed ? "lg:justify-center lg:px-0 px-5" : "px-5"} py-2.5 text-sm leading-snug text-left transition-colors ${section === "materiais" || section.startsWith("curso-")
              ? "relative bg-sky/10 text-sky-300 font-bold border-l-2 border-transparent before:absolute before:inset-y-0 before:-left-0.5 before:w-1.5 before:rounded-r-md before:bg-sky-300"
              : "text-white/70 hover:bg-white/5 hover:text-white border-l-2 border-transparent"
              }`}
          >
            <BookOpen size={21} className="shrink-0" />
            {!isSidebarCollapsed && <span>Material de Estudo</span>}
          </button>

          {/* Cadeiras do Meu Curso */}
          <button
            type="button"
            onClick={() => {
              setSection("cadeiras");
              setIsMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 ${isSidebarCollapsed ? "lg:justify-center lg:px-0 px-5" : "px-5"} py-2.5 text-sm leading-snug text-left transition-colors ${section === "cadeiras"
              ? "relative bg-sky/10 text-sky-300 font-bold border-l-2 border-transparent before:absolute before:inset-y-0 before:-left-0.5 before:w-1.5 before:rounded-r-md before:bg-sky-300"
              : "text-white/70 hover:bg-white/5 hover:text-white border-l-2 border-transparent"
              }`}
          >
            <GraduationCap size={21} className="shrink-0" />
            {!isSidebarCollapsed && <span>Cadeiras & Docentes</span>}
          </button>

          {/* Pautas & Resultados */}
          <button
            type="button"
            onClick={() => {
              setSection("pautas");
              setIsMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 ${isSidebarCollapsed ? "lg:justify-center lg:px-0 px-5" : "px-5"} py-2.5 text-sm leading-snug text-left transition-colors ${section === "pautas"
              ? "relative bg-sky/10 text-sky-300 font-bold border-l-2 border-transparent before:absolute before:inset-y-0 before:-left-0.5 before:w-1.5 before:rounded-r-md before:bg-sky-300"
              : "text-white/70 hover:bg-white/5 hover:text-white border-l-2 border-transparent"
              }`}
          >
            <ClipboardList size={21} className="shrink-0" />
            {!isSidebarCollapsed && <span>Notas de Frequência</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setSection("propinas");
              setIsMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 ${isSidebarCollapsed ? "lg:justify-center lg:px-0 px-5" : "px-5"} py-2.5 text-sm leading-snug text-left transition-colors ${section === "propinas"
              ? "relative bg-sky/10 text-sky-300 font-bold border-l-2 border-transparent before:absolute before:inset-y-0 before:-left-0.5 before:w-1.5 before:rounded-r-md before:bg-sky-300"
              : "text-white/70 hover:bg-white/5 hover:text-white border-l-2 border-transparent"
              }`}
          >
            <Wallet size={21} className="shrink-0" />
            {!isSidebarCollapsed && <span>Propinas</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setSection("doc-minutas");
              setIsMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 ${isSidebarCollapsed ? "lg:justify-center lg:px-0 px-5" : "px-5"} py-2.5 text-sm leading-snug text-left transition-colors ${section === "doc-minutas"
              ? "relative bg-sky/10 text-sky-300 font-bold border-l-2 border-transparent before:absolute before:inset-y-0 before:-left-0.5 before:w-1.5 before:rounded-r-md before:bg-sky-300"
              : "text-white/70 hover:bg-white/5 hover:text-white border-l-2 border-transparent"
              }`}
          >
            <FileText size={21} className="shrink-0" />
            {!isSidebarCollapsed && <span>Minutas</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setSection("doc-requerimentos");
              setIsMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 ${isSidebarCollapsed ? "lg:justify-center lg:px-0 px-5" : "px-5"} py-2.5 text-sm leading-snug text-left transition-colors ${section === "doc-requerimentos"
              ? "relative bg-sky/10 text-sky-300 font-bold border-l-2 border-transparent before:absolute before:inset-y-0 before:-left-0.5 before:w-1.5 before:rounded-r-md before:bg-sky-300"
              : "text-white/70 hover:bg-white/5 hover:text-white border-l-2 border-transparent"
              }`}
          >
            <FileText size={21} className="shrink-0" />
            {!isSidebarCollapsed && <span>Requerimentos</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setSection("configuracoes");
              setIsMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 ${isSidebarCollapsed ? "lg:justify-center lg:px-0 px-5" : "px-5"} py-2.5 text-sm leading-snug text-left transition-colors ${section === "configuracoes"
              ? "relative bg-sky/10 text-sky-300 font-bold border-l-2 border-transparent before:absolute before:inset-y-0 before:-left-0.5 before:w-1.5 before:rounded-r-md before:bg-sky-300"
              : "text-white/70 hover:bg-white/5 hover:text-white border-l-2 border-transparent"
              }`}
          >
            <Settings size={21} className="shrink-0" />
            {!isSidebarCollapsed && <span>Configurações</span>}
          </button>

        </nav>

        {/* Rodapé da Sidebar (Conta do Estudante com Botão de Expandir / Colapsar) */}
        <div className={`p-4 bg-black/20 flex items-center gap-3 ${isSidebarCollapsed ? "lg:flex-col lg:px-0 justify-between lg:justify-center" : "justify-between"}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative h-9 w-9 rounded-full bg-leaf flex items-center justify-center text-white font-bold text-xs shrink-0 overflow-hidden">
              <span>{perfil?.nome ? perfil.nome[0].toUpperCase() : "E"}</span>
              {/* Se a fotografia falhar, fica a inicial por baixo */}
              {perfil?.avatar_url && (
                <img key={perfil.avatar_url} src={perfil.avatar_url} alt="" onError={(e) => (e.currentTarget.style.display = "none")} className="absolute inset-0 h-full w-full object-cover" />
              )}
            </div>
            {!isSidebarCollapsed && (
              <div className="min-w-0 overflow-hidden">
                <p className="text-xs font-bold text-white truncate">{perfil?.nome || "Estudante"}</p>
                <p className="text-[10px] text-white/60 truncate">{perfil?.email || "estudante@esj.ac.mz"}</p>
              </div>
            )}
          </div>

          {/* Botão de Expandir / Colapsar a barra lateral na posição da conta */}
          <button
            type="button"
            onClick={() => setIsSidebarCollapsed((v) => !v)}
            title={isSidebarCollapsed ? "Expandir barra lateral" : "Colapsar barra lateral"}
            className="hidden lg:flex p-2 text-white/60 hover:text-white hover:bg-white/10 rounded transition-colors shrink-0"
          >
            {isSidebarCollapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
          </button>
        </div>
        {alca}
      </aside>

      {/* Conteúdo Principal do Dashboard do Estudante */}
      <main className="painel-conteudo flex-1 min-w-0 pt-16 lg:pt-0">
        {/* Barra Superior */}
        <header className="sticky top-0 z-30 min-h-[64px] lg:h-16 bg-navy-900 text-white border-b border-white/10 px-4 sm:px-5 py-2 flex items-center justify-between gap-4 shadow-sm">
          {section === "conta" ? <span /> : (
          <div>
            <h2 className="font-serif text-lg lg:text-xl font-bold text-white">
              {section === "configuracoes" && "Configurações da Conta & Segurança"}
              {(section.startsWith("curso-") || section === "materiais") && `Material de Estudo — ${CURSOS_DOCENCIA.find((c) => c.slug === curso)?.titulo || "Meu Curso"}`}
              {section === "cadeiras" && `Cadeiras e Docentes Leccionadores (${regime.toUpperCase()})`}
              {section === "pautas" && "Pautas Eletrónicas e Frequências"}
              {section === "propinas" && "Propinas"}
              {section === "calendario" && "Calendário Académico Oficial 2026"}
              {section === "doc-minutas" && "Documentos — Minutas Académicas"}
              {section === "doc-requerimentos" && "Documentos — Requerimentos Oficiais"}
            </h2>
            <p className="mt-0.5 text-[11px] font-bold tracking-widest text-sky uppercase">Portal do Estudante · ESJ</p>
          </div>
          )}

          <div className="flex items-center gap-3 shrink-0">
            <MenuUtilizador email={perfil?.email || ""} onPainel={() => setSection("conta")} onSair={sair} />
          </div>
        </header>

        {/* SECÇÃO: MINHA CONTA E SITUAÇÃO ACADÉMICA */}
        {section === "conta" && (
          <div className="p-4 sm:p-5 space-y-5">
            {/* Cartão do Perfil do Estudante */}
            {(() => {
              const isRegularizado = perfil?.regularizado !== false;
              return (
                <div
                  className={`-mx-4 -mt-4 sm:-mx-5 sm:-mt-5 px-4 sm:px-5 py-4 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-5 transition-all ${isRegularizado
                      ? "bg-gradient-to-r from-[#1b3158] to-[#27426f] text-white"
                      : "bg-gradient-to-r from-[#1b3158] via-crimson/30 to-[#27426f] text-white border-b-2 border-crimson/60 shadow-crimson/20"
                    }`}
                >
                  <div className="flex items-center gap-5">
                    <div className="relative h-16 w-16 rounded-full bg-leaf flex items-center justify-center text-white font-bold text-2xl shadow-inner border-2 border-white/20 shrink-0 overflow-hidden">
                      <span>{perfil?.nome ? perfil.nome[0].toUpperCase() : "E"}</span>
                      {perfil?.avatar_url && (
                        <img key={perfil.avatar_url} src={perfil.avatar_url} alt="" onError={(e) => (e.currentTarget.style.display = "none")} className="absolute inset-0 h-full w-full object-cover" />
                      )}
                    </div>
                    <div>
                      <p className="font-serif font-bold !text-lg md:!text-xl text-white">
                        {perfil?.nome || "Estudante"}
                      </p>
                      <div className="text-xs text-white/70 mt-2 space-y-1">
                        <div>N.º de Estudante: <strong className="text-sky-300 font-mono text-sm">{perfil?.numeroEstudante || minhasNotas?.[0]?.numeroEstudante || "—"}</strong></div>
                        <div className="text-emerald-400 text-xs font-bold tracking-wide mt-0.5">{semestreActual}</div>
                      </div>
                    </div>
                  </div>

                  <div className="border-t md:border-t-0 md:border-l border-white/15 pt-4 md:pt-0 md:pl-6 space-y-1 shrink-0 text-xs">
                    <p className="text-white/60">Curso Frequentado:</p>
                    <p className="font-serif font-bold text-white text-xs">
                      {CURSOS_DOCENCIA.find((c) => c.slug === curso)?.titulo || "Jornalismo"}
                    </p>
                    <p className="text-white/70 mt-1.5">
                      Delegação de: <span className="font-bold text-white">Maputo - MP</span>
                    </p>
                  </div>
                </div>
              );
            })()}

            {/* Painel de Indicadores — só pautas finais aprovadas pelo DP */}
            {(() => {
              const notas = notasVisiveis;
              const aprovadas = notas.filter((n) => n.publicado && n.resultado === "Aprovado").length;
              const emFreq = notas.filter((n) => !n.publicado || n.resultado === "Em Frequência" || n.resultado === "Admitido").length;
              const reprovadas = notas.filter((n) => n.publicado && (n.resultado === "Reprovado" || n.resultado === "Excluído")).length;
              const finais = notas.filter((n) => n.publicado && n.mediaFinal != null).map((n) => Number(n.mediaFinal));
              const media = finais.length ? finais.reduce((a, b) => a + b, 0) / finais.length : null;
              return (
            <div className="indicadores grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-lg border border-navy-100 shadow-sm flex items-start gap-4">
                <div className="p-3 bg-leaf/10 text-leaf rounded-lg shrink-0">
                  <CheckCircle2 size={24} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-navy-900/60 uppercase tracking-wider">Cadeiras Aprovadas</p>
                  <p className="text-[11px] text-leaf font-bold">Pauta final aprovada</p>
                  <p className="font-serif font-bold text-2xl text-navy-900 mt-0.5">{aprovadas}</p>
                </div>
              </div>

              <div className="bg-white p-5 rounded-lg border border-navy-100 shadow-sm flex items-start gap-4">
                <div className="p-3 bg-sky/10 text-sky rounded-lg shrink-0">
                  <Clock size={24} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-navy-900/60 uppercase tracking-wider">Em Frequência</p>
                  <p className="text-[11px] text-sky font-bold">Notas de frequência</p>
                  <p className="font-serif font-bold text-2xl text-navy-900 mt-0.5">{emFreq}</p>
                </div>
              </div>

              <div className="bg-white p-5 rounded-lg border border-navy-100 shadow-sm flex items-start gap-4">
                <div className="p-3 bg-crimson/10 text-crimson rounded-lg shrink-0">
                  <AlertTriangle size={24} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-navy-900/60 uppercase tracking-wider">Reprovadas</p>
                  <p className="text-[11px] text-crimson font-bold">Pauta final</p>
                  <p className="font-serif font-bold text-2xl text-navy-900 mt-0.5">{reprovadas}</p>
                </div>
              </div>

              <div className="bg-white p-5 rounded-lg border border-navy-100 shadow-sm flex items-start gap-4">
                <div className="p-3 bg-navy-900/10 text-navy-900 rounded-lg shrink-0">
                  <GraduationCap size={24} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-navy-900/60 uppercase tracking-wider">Média Acumulada</p>
                  <p className="text-[11px] text-navy-900/70 font-bold">Só cadeiras aprovadas</p>
                  <p className="font-serif font-bold text-2xl text-navy-900 mt-0.5">
                    {media != null ? media.toFixed(1) : "—"}{" "}
                    <span className="text-xs font-sans font-normal text-navy-900/50">/ 20 V</span>
                  </p>
                </div>
              </div>
            </div>
              );
            })()}

            {admissao && !bloqueioDivida && (
              <div className="bg-white border border-navy-100 rounded-lg shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-navy-100 bg-cream/70">
                  <h3 className="font-serif text-lg font-bold text-navy-900">Exame de Admissão</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="pauta-tabela w-full min-w-[560px] text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-navy-900/5 border-b border-navy-100 text-navy-900 text-sm font-bold uppercase">
                        <th className="p-4">Português</th>
                        <th className="p-4">História</th>
                        <th className="p-4">Média</th>
                        <th className="text-right p-4">Resultado</th>
                      </tr>
                    </thead>
                    <tbody className="text-navy-900 font-medium">
                      <tr>
                        <td className="p-4">{admissao.portugues.toFixed(1)}</td>
                        <td className="p-4">{admissao.historia.toFixed(1)}</td>
                        <td className="p-4 font-bold">{mediaFinal(admissao.portugues, admissao.historia).toFixed(1)}</td>
                        <td className="text-right p-4 font-bold">{classificacao(mediaFinal(admissao.portugues, admissao.historia))}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Tabela da Situação Académica por Disciplina com Tabs de Anos */}
            <div className="bg-white border border-navy-100 rounded-lg shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-navy-100 bg-cream/70 flex flex-col gap-3">
                <div>
                  <h3 className="font-serif text-lg font-bold text-navy-900">
                    Situação Académica Detalhada por Disciplina
                  </h3>
                  <p className="text-xs text-navy-900/60 mt-0.5">
                    Histórico das disciplinas passadas, chumbadas e em frequência no curso de {CURSOS_DOCENCIA.find((c) => c.slug === curso)?.titulo}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Seletor de Semestre com Dropdown (PRIMEIRO) */}
                  <div className="inline-flex items-center bg-white border border-navy-100 rounded h-9">
                    <Select
                      aria-label="Semestre"
                      value={semestreSelecionado}
                      onChange={(e) => {
                        setSemestreSelecionado(Number(e.target.value));
                        guardarConsulta(anoSelecionado, Number(e.target.value));
                      }}
                      className="!h-[34px] !min-h-0 !w-56 text-navy-900 text-xs font-bold px-3 rounded focus:outline-none focus:border-sky cursor-pointer"
                    >
                      <option value={0}>Todos os Semestres</option>
                      <option value={1}>1º Semestre</option>
                      <option value={2}>2º Semestre</option>
                    </Select>
                  </div>

                  {/* Seletor de Ano (DEPOIS) */}
                  <div className="inline-flex sm:ml-auto items-center gap-1 bg-white px-0 border border-navy-100 rounded h-9">
                    <span className="text-[11px] font-bold text-navy-900/60 px-2 uppercase tracking-wider">Ano:</span>
                    {([1, 2, 3, 4] as const).map((ano) => (
                      <button
                        key={ano}
                        type="button"
                        onClick={() => {
                          setAnoSelecionado(ano);
                          guardarConsulta(ano, semestreSelecionado);
                        }}
                        className={`!h-[34px] !min-h-0 px-3 py-1.5 text-xs font-bold rounded transition-colors ${anoSelecionado === ano
                          ? "bg-navy-900 text-white shadow-sm"
                          : "text-navy-900/60 hover:text-navy-900 hover:bg-cream"
                          }`}
                      >
                        {ano}º Ano
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-px bg-navy-100">
                {(() => {
                  const cadeirasDoPeriodo = cadeirasCurriculo.filter(
                    (cad) =>
                      cad.ano === anoSelecionado &&
                      (semestreSelecionado === 0 || cad.semestre === semestreSelecionado)
                  );
                  if (cadeirasDoPeriodo.length === 0) {
                    return (
                      <p className="p-8 text-center text-navy-900/50 italic font-medium text-xs">
                        Nenhuma disciplina registrada para o {anoSelecionado}º Ano {semestreSelecionado > 0 ? `(${semestreSelecionado}º Semestre)` : ""}.
                      </p>
                    );
                  }
                  return cadeirasDoPeriodo.map((cad) => {
                    const isExpanded = cadeirasExpandidas[cad.id];
                    const notaReal = notasVisiveis.find((n) => n.cadeiraCodigo === cad.codigo);
                    const r = resumoNotaParaEstudante(notaReal);
                    const notaMostrada = r.pautaFinalAprovada
                      ? r.mediaFinal
                      : r.notaFrequencia;
                    const notaStr = notaMostrada != null ? `${Number(notaMostrada).toFixed(1)} V` : "—";
                    const res = r.resultado;
                    const isAprovado = res === "Aprovado" || res === "Dispensado";
                    const isReprovado = res === "Reprovado" || res === "Excluído";
                    const isFrequencia = !bloqueioDivida && !isAprovado && !isReprovado;
                    const lancadaPeloDocente = r.temLancamento;
                    const t1 = r.t1;
                    const t2 = r.t2;
                    const trab = r.trabalho;
                    return (
                      <div
                        key={cad.id}
                        onClick={() => setCadeirasExpandidas((p) => ({ ...p, [cad.id]: !p[cad.id] }))}
                        className={`p-4 space-y-2 cursor-pointer text-xs ${
                          isReprovado ? "bg-crimson/5" : isFrequencia ? "bg-sky/5" : "bg-white"
                        } ${isExpanded ? "md:col-span-2" : ""}`}
                      >
                        <div className="flex items-start gap-2">
                          {isExpanded ? (
                            <ChevronDown size={16} className="text-navy-900/60 shrink-0 mt-0.5" />
                          ) : (
                            <ChevronRight size={16} className="text-navy-900/60 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="font-bold font-serif text-sm text-navy-900">
                              {cad.nome}{" "}
                              <span className="text-[10px] text-navy-900/40 font-mono font-normal">({cad.codigo})</span>
                            </p>
                            <p className="text-navy-900/60 mt-0.5">
                              {cad.ano}º Ano · {cad.semestre}º Semestre
                            </p>
                            {lancadaPeloDocente && (
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-leaf bg-leaf/10 border border-leaf/30 px-1.5 py-0.5 rounded mt-1">
                                <CheckCircle2 size={10} /> {r.pautaFinalAprovada ? "Pauta final" : "Frequência"}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 pl-6">
                          <span
                            className={`font-bold font-mono px-2 py-0.5 rounded text-[11px] ${
                              isReprovado ? "text-crimson bg-crimson/10" : isFrequencia ? "text-sky bg-sky/10" : "text-navy-900 bg-navy-900/5"
                            }`}
                          >
                            {notaStr}
                          </span>
                          {isAprovado && (
                            <span className="inline-flex items-center gap-1 bg-leaf/10 border border-leaf/30 text-leaf font-bold px-2 py-0.5 rounded text-[11px]">
                              <CheckCircle2 size={11} /> Aprovado
                            </span>
                          )}
                          {isFrequencia && (
                            <span className="inline-flex items-center gap-1 bg-sky/10 border border-sky/30 text-sky font-bold px-2 py-0.5 rounded text-[11px]">
                              <Clock size={11} /> Em Frequência
                            </span>
                          )}
                          {isReprovado && (
                            <span className="inline-flex items-center gap-1 bg-crimson/10 border border-crimson/30 text-crimson font-bold px-2 py-0.5 rounded text-[11px]">
                              <AlertTriangle size={11} /> {res}
                            </span>
                          )}
                        </div>
                        {isExpanded && (
                          <div className="grid grid-cols-2 gap-2 pl-6 pt-1">
                            <div className="p-2.5 bg-white rounded border border-navy-100 shadow-sm">
                              <span className="text-navy-900/60 text-[10px] uppercase font-bold block">1º Teste (30%)</span>
                              <span className="font-mono font-bold text-sm text-navy-900">{t1 != null ? `${t1.toFixed(1)} V` : "—"}</span>
                            </div>
                            <div className="p-2.5 bg-white rounded border border-navy-100 shadow-sm">
                              <span className="text-navy-900/60 text-[10px] uppercase font-bold block">2º Teste (30%)</span>
                              <span className="font-mono font-bold text-sm text-navy-900">{t2 != null ? `${t2.toFixed(1)} V` : "—"}</span>
                            </div>
                            <div className="p-2.5 bg-white rounded border border-navy-100 shadow-sm">
                              <span className="text-navy-900/60 text-[10px] uppercase font-bold block">Trabalho (40%)</span>
                              <span className="font-mono font-bold text-sm text-navy-900">{trab != null ? `${trab.toFixed(1)} V` : "—"}</span>
                            </div>
                            <div className={`p-2.5 bg-white rounded border shadow-sm ${isReprovado ? "border-crimson/40" : "border-leaf/40"}`}>
                              <span className={`text-[10px] uppercase font-bold block ${isReprovado ? "text-crimson" : "text-leaf"}`}>
                                {r.pautaFinalAprovada ? "Média Final" : "Nota de Frequência"}
                              </span>
                              <span className={`font-mono font-bold text-sm ${isReprovado ? "text-crimson" : "text-leaf"}`}>
                                {notaStr}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>

              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-navy-900/5 border-b border-navy-100 text-navy-900 font-bold uppercase tracking-wider">
                      <th className="p-4">Cadeira / Disciplina</th>
                      <th className="p-4">Lançado</th>
                      <th className="p-4">Ano & Semestre</th>
                      <th className="p-4 text-center">Nota</th>
                      <th className="p-4 text-right">Resultado</th>
                      <th className="p-4 text-right">Situação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy-100 text-navy-900 font-medium">
                    {(() => {
                      const cadeirasDoPeriodo = cadeirasCurriculo.filter(
                        (cad) =>
                          cad.ano === anoSelecionado &&
                          (semestreSelecionado === 0 || cad.semestre === semestreSelecionado)
                      );

                      if (cadeirasDoPeriodo.length === 0) {
                        return (
                          <tr>
                            <td colSpan={6} className="p-8 text-center text-navy-900/50 italic font-medium">
                              Nenhuma disciplina registrada para o {anoSelecionado}º Ano {semestreSelecionado > 0 ? `(${semestreSelecionado}º Semestre)` : ""}.
                            </td>
                          </tr>
                        );
                      }

                      return cadeirasDoPeriodo.map((cad) => {
                        const isExpanded = cadeirasExpandidas[cad.id];
                        // Nota lançada pelo docente (real) tem sempre prioridade sobre o histórico estático
                        const notaReal = notasVisiveis.find((n) => n.cadeiraCodigo === cad.codigo);
                        const r = resumoNotaParaEstudante(notaReal);
                        const notaMostrada = r.pautaFinalAprovada
                          ? r.mediaFinal
                          : r.notaFrequencia;
                        const notaStr = notaMostrada != null ? `${Number(notaMostrada).toFixed(1)} V` : "—";
                        const res = r.resultado;
                        const isAprovado = res === "Aprovado" || res === "Dispensado";
                        const isReprovado = res === "Reprovado" || res === "Excluído";
                        const isFrequencia = !bloqueioDivida && !isAprovado && !isReprovado;
                        const lancadaPeloDocente = r.temLancamento;

                        const t1 = r.t1;
                        const t2 = r.t2;
                        const trab = r.trabalho;

                        return (
                          <Fragment key={cad.id}>
                            <tr
                              onClick={() =>
                                setCadeirasExpandidas((p) => ({
                                  ...p,
                                  [cad.id]: !p[cad.id],
                                }))
                              }
                              className={`hover:bg-cream/40 transition-colors cursor-pointer ${
                                isReprovado
                                  ? "bg-crimson/5"
                                  : isFrequencia
                                  ? "bg-sky/5"
                                  : ""
                              }`}
                            >
                              <td className="px-4 py-2 font-bold font-serif text-sm flex items-center gap-2">
                                <button
                                  type="button"
                                  className="p-1 text-navy-900/60 hover:text-sky"
                                >
                                  {isExpanded ? (
                                    <ChevronDown size={16} />
                                  ) : (
                                    <ChevronRight size={16} />
                                  )}
                                </button>
                                <span>{cad.nome}</span>
                                <span className="text-[10px] text-navy-900/40 font-mono font-normal">
                                  ({cad.codigo})
                                </span>
                              </td>
                              <td className="px-4 py-2">
                                {lancadaPeloDocente && (
                                  <span
                                    title="Nota lançada pelo docente"
                                    className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-leaf bg-leaf/10 border border-leaf/30 px-1.5 py-0.5 rounded"
                                  >
                                    <CheckCircle2 size={10} /> Lançada
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-2 text-navy-900/70">
                                {cad.ano}º Ano · {cad.semestre}º Semestre
                              </td>
                              <td
                                className={`px-4 py-2 text-center font-bold text-sm font-mono ${
                                  isReprovado
                                    ? "text-crimson"
                                    : isFrequencia
                                    ? "text-sky"
                                    : "text-navy-900"
                                }`}
                              >
                                {notaStr}
                              </td>
                              <td className="px-4 py-2 text-center">
                                {isAprovado && (
                                  <span className="inline-flex items-center gap-1 bg-leaf/10 border border-leaf/30 text-leaf font-bold px-2.5 py-1 rounded text-[11px]">
                                    <CheckCircle2 size={12} /> Aprovado
                                  </span>
                                )}
                                {isFrequencia && (
                                  <span className="inline-flex items-center gap-1 bg-sky/10 border border-sky/30 text-sky font-bold px-2.5 py-1 rounded text-[11px]">
                                    <Clock size={12} /> Em Frequência
                                  </span>
                                )}
                                {isReprovado && (
                                  <span className="inline-flex items-center gap-1 bg-crimson/10 border border-crimson/30 text-crimson font-bold px-2.5 py-1 rounded text-[11px]">
                                    <AlertTriangle size={12} /> {res}
                                  </span>
                                )}
                              </td>
                              <td
                                className={`px-4 py-2 text-right font-bold font-sans ${
                                  isReprovado
                                    ? "text-crimson"
                                    : isFrequencia
                                    ? "text-sky"
                                    : isAprovado
                                    ? "text-leaf"
                                    : "text-navy-900/40"
                                }`}
                              >
                                {isAprovado
                                  ? "Passada"
                                  : isFrequencia
                                  ? "A Decorrer"
                                  : isReprovado
                                  ? "Chumbada"
                                  : "—"}
                              </td>
                            </tr>

                            {/* Dropdown de testes feitos e resultados ao expandir */}
                            {isExpanded && (
                              <tr
                                className={
                                  isReprovado
                                    ? "bg-crimson/5"
                                    : isFrequencia
                                    ? "bg-sky/5"
                                    : "bg-cream/40"
                                }
                              >
                                <td
                                  colSpan={6}
                                  className="px-4 py-2 pl-10 border-t border-navy-100/60"
                                >
                                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                                    <div className="p-3 bg-white rounded border border-navy-100 shadow-sm">
                                      <span className="text-navy-900/60 text-[10px] uppercase font-bold block">
                                        1º Teste Escrito (30%)
                                      </span>
                                      <span className="font-mono font-bold text-sm text-navy-900">
                                        {t1 != null ? `${t1.toFixed(1)} V` : "—"}
                                      </span>
                                    </div>
                                    <div className="p-3 bg-white rounded border border-navy-100 shadow-sm">
                                      <span className="text-navy-900/60 text-[10px] uppercase font-bold block">
                                        2º Teste Escrito (30%)
                                      </span>
                                      <span className="font-mono font-bold text-sm text-navy-900">
                                        {t2 != null ? `${t2.toFixed(1)} V` : "—"}
                                      </span>
                                    </div>
                                    <div className="p-3 bg-white rounded border border-navy-100 shadow-sm">
                                      <span className="text-navy-900/60 text-[10px] uppercase font-bold block">
                                        Trabalho / Pesquisa (40%)
                                      </span>
                                      <span className="font-mono font-bold text-sm text-navy-900">
                                        {trab != null ? `${trab.toFixed(1)} V` : "—"}
                                      </span>
                                    </div>
                                    <div
                                      className={`p-3 bg-white rounded border shadow-sm ${
                                        isReprovado
                                          ? "border-crimson/40"
                                          : "border-leaf/40"
                                      }`}
                                    >
                                      <span
                                        className={`text-[10px] uppercase font-bold block ${
                                          isReprovado ? "text-crimson" : "text-leaf"
                                        }`}
                                      >
                                        {r.pautaFinalAprovada ? "Média Final (MF)" : "Nota de Frequência"}
                                      </span>
                                      <span
                                        className={`font-mono font-bold text-sm ${
                                          isReprovado ? "text-crimson" : "text-leaf"
                                        }`}
                                      >
                                        {notaStr}
                                      </span>
                                      <span
                                        className={`text-[10px] block font-semibold ${
                                          isReprovado ? "text-crimson" : "text-leaf"
                                        }`}
                                      >
                                        {res ?? "—"}
                                      </span>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SECÇÃO: CONFIGURAÇÕES DA CONTA & SEGURANÇA */}
        {section === "configuracoes" && (
          <div className="p-4 sm:p-5 space-y-5">
            {/* Cabeçalho do perfil */}
            <div className="bg-gradient-to-r from-navy-900 via-navy-800 to-navy-900 rounded-xl p-6 sm:p-8 text-white shadow-md border border-navy-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
              <div className="flex items-center gap-5">
                <div className="relative h-16 w-16 rounded-full bg-leaf flex items-center justify-center text-white font-bold text-2xl shadow-inner border-2 border-white/20 shrink-0 overflow-hidden">
                  {perfil?.avatar_url ? (
                    <img src={perfil.avatar_url} alt={perfil.nome} className="h-full w-full object-cover" />
                  ) : (
                    <span>{perfil?.nome ? perfil.nome[0].toUpperCase() : "E"}</span>
                  )}
                </div>
                <div>
                  <h3 className="font-serif font-bold text-lg md:text-xl lg:text-2xl text-white">
                    Configurações da Conta
                  </h3>
                  <p className="text-xs text-white/70 mt-1">
                    Gerir dados pessoais, contactos de emergência e segurança da sua conta de estudante
                  </p>
                </div>
              </div>
              <div className="px-3.5 h-9 flex items-center bg-white/10 rounded-lg text-xs font-semibold text-sky-300 border border-white/15 shrink-0">
                N.º de Estudante: {perfil?.numeroEstudante || minhasNotas?.[0]?.numeroEstudante || "—"}
              </div>
            </div>

            {/* Mensagens de Sucesso / Erro Globais */}
            {sucessoConfig && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs font-semibold flex items-center justify-between gap-3 animate-fadeIn">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                  <span>{sucessoConfig}</span>
                </div>
                <button type="button" onClick={() => setSucessoConfig(null)} className="text-emerald-700 hover:text-emerald-900">
                  <X size={16} />
                </button>
              </div>
            )}

            {erroConfig && (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs font-semibold flex items-center justify-between gap-3 animate-fadeIn">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={18} className="text-rose-600 shrink-0" />
                  <span>{erroConfig}</span>
                </div>
                <button type="button" onClick={() => setErroConfig(null)} className="text-rose-700 hover:text-rose-900">
                  <X size={16} />
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Form 1: Dados Pessoais e de Contacto */}
              <div className="lg:col-span-2 bg-white border border-navy-100 rounded-xl p-6 sm:p-8 shadow-sm space-y-6">
                <div className="border-b border-navy-100 pb-4">
                  <h4 className="font-serif text-lg font-bold text-navy-900 flex items-center gap-2">
                    <User size={20} className="text-sky" /> Dados Pessoais & Contactos
                  </h4>
                  <p className="text-xs text-navy-900/60 mt-0.5">
                    Atualize os seus dados de identificação e números de contacto
                  </p>
                </div>

                <form onSubmit={handleGuardarDadosPessoais} className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <label className="block sm:col-span-2">
                      <span className="block text-xs font-bold text-navy-900 mb-1.5">Fotografia</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => {
                          void carregarFoto(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                        className="block w-full text-xs text-navy-900/70 file:mr-3 file:h-9 file:cursor-pointer file:rounded file:border file:border-navy-100 file:bg-white file:px-3 file:text-xs file:font-bold file:text-navy-900"
                      />
                    </label>
                    <div>
                      <label className="block text-xs font-bold text-navy-900 mb-1.5">
                        Nome Completo *
                      </label>
                      <input
                        type="text"
                        required
                        value={nomeForm}
                        onChange={(e) => setNomeForm(e.target.value)}
                        className="w-full p-3 bg-white border border-navy-100 rounded-lg text-xs font-medium text-navy-900 focus:outline-none focus:border-sky"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-navy-900 mb-1.5">
                        Endereço de E-mail *
                      </label>
                      <input
                        type="email"
                        required
                        value={emailForm}
                        onChange={(e) => setEmailForm(e.target.value)}
                        className="w-full p-3 bg-white border border-navy-100 rounded-lg text-xs font-medium text-navy-900 focus:outline-none focus:border-sky"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-navy-900 mb-1.5">
                        Telefone / WhatsApp *
                      </label>
                      <input
                        type="text"
                        placeholder="+258 84/86 000 0000"
                        value={telefoneForm}
                        onChange={(e) => setTelefoneForm(e.target.value)}
                        className="w-full p-3 bg-white border border-navy-100 rounded-lg text-xs font-medium text-navy-900 focus:outline-none focus:border-sky"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-navy-900 mb-1.5">
                        N.º de BI / NUIT
                      </label>
                      <input
                        type="text"
                        placeholder="110100000000A / 100000000"
                        value={biForm}
                        onChange={(e) => setBiForm(e.target.value)}
                        className="w-full p-3 bg-white border border-navy-100 rounded-lg text-xs font-medium text-navy-900 focus:outline-none focus:border-sky"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-navy-900 mb-1.5">
                        Endereço de Residência (Bairro, Cidade)
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Bairro Polana Cimento, Av. Eduardo Mondlane, Maputo"
                        value={enderecoForm}
                        onChange={(e) => setEnderecoForm(e.target.value)}
                        className="w-full p-3 bg-white border border-navy-100 rounded-lg text-xs font-medium text-navy-900 focus:outline-none focus:border-sky"
                      />
                    </div>
                  </div>

                  {/* Contacto de Emergência */}
                  <div className="pt-6 border-t border-navy-100 space-y-4">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-navy-900/70">
                      Contacto de Emergência / Encarregado
                    </h5>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-xs font-bold text-navy-900 mb-1.5">
                          Nome do Contacto
                        </label>
                        <input
                          type="text"
                          placeholder="Ex: Carlos Zacarias Macuácua (Pai)"
                          value={emergenciaNomeForm}
                          onChange={(e) => setEmergenciaNomeForm(e.target.value)}
                          className="w-full p-3 bg-white border border-navy-100 rounded-lg text-xs font-medium text-navy-900 focus:outline-none focus:border-sky"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-navy-900 mb-1.5">
                          Telefone do Contacto
                        </label>
                        <input
                          type="text"
                          placeholder="+258 82/84/86 000 0000"
                          value={emergenciaTelefoneForm}
                          onChange={(e) => setEmergenciaTelefoneForm(e.target.value)}
                          className="w-full p-3 bg-white border border-navy-100 rounded-lg text-xs font-medium text-navy-900 focus:outline-none focus:border-sky"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={loadingConfig}
                      className="bg-navy-800 hover:bg-sky text-white font-bold text-xs px-6 py-3.5 rounded-lg transition-colors shadow-sm flex items-center gap-2"
                    >
                      <Save size={16} />
                      <span>{loadingConfig ? "A GUARDAR..." : "GUARDAR ALTERAÇÕES DO PERFIL"}</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Form 2: Alterar Palavra-passe */}
              <div className="space-y-6">
                <div className="bg-white border border-navy-100 rounded-xl p-6 sm:p-8 shadow-sm space-y-6">
                  <div className="border-b border-navy-100 pb-4">
                    <h4 className="font-serif text-lg font-bold text-navy-900 flex items-center gap-2">
                      <Lock size={20} className="text-leaf" /> Alterar Palavra-passe
                    </h4>
                    <p className="text-xs text-navy-900/60 mt-0.5">
                      Atualize a senha de acesso ao portal do estudante
                    </p>
                  </div>

                  <form onSubmit={handleAlterarPassword} className="space-y-5">
                    <div>
                      <label className="block text-xs font-bold text-navy-900 mb-1.5">
                        Palavra-passe Atual
                      </label>
                      <div className="relative">
                      <input
                        type={verSenha.atual ? "text" : "password"}
                        placeholder="••••••••"
                        value={senhaAtualForm}
                        onChange={(e) => setSenhaAtualForm(e.target.value)}
                        className="w-full p-3 bg-white border border-navy-100 rounded-lg text-xs font-medium text-navy-900 focus:outline-none focus:border-sky pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setVerSenha((v) => ({ ...v, atual: !v.atual }))}
                        aria-label={verSenha.atual ? "Esconder palavra-passe" : "Mostrar palavra-passe"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-navy-900/55 hover:text-navy-900"
                      >
                        {verSenha.atual ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-navy-900 mb-1.5">
                        Nova Palavra-passe *
                      </label>
                      <div className="relative">
                      <input
                        type={verSenha.nova ? "text" : "password"}
                        required
                        placeholder="Mínimo 6 caracteres"
                        value={novaSenhaForm}
                        onChange={(e) => setNovaSenhaForm(e.target.value)}
                        className="w-full p-3 bg-white border border-navy-100 rounded-lg text-xs font-medium text-navy-900 focus:outline-none focus:border-sky pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setVerSenha((v) => ({ ...v, nova: !v.nova }))}
                        aria-label={verSenha.nova ? "Esconder palavra-passe" : "Mostrar palavra-passe"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-navy-900/55 hover:text-navy-900"
                      >
                        {verSenha.nova ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-navy-900 mb-1.5">
                        Confirmar Nova Palavra-passe *
                      </label>
                      <div className="relative">
                      <input
                        type={verSenha.confirmar ? "text" : "password"}
                        required
                        placeholder="Repita a nova palavra-passe"
                        value={confirmarSenhaForm}
                        onChange={(e) => setConfirmarSenhaForm(e.target.value)}
                        className="w-full p-3 bg-white border border-navy-100 rounded-lg text-xs font-medium text-navy-900 focus:outline-none focus:border-sky pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setVerSenha((v) => ({ ...v, confirmar: !v.confirmar }))}
                        aria-label={verSenha.confirmar ? "Esconder palavra-passe" : "Mostrar palavra-passe"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-navy-900/55 hover:text-navy-900"
                      >
                        {verSenha.confirmar ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loadingConfig}
                      className="w-full bg-leaf hover:bg-leaf/90 text-white font-bold text-xs py-3.5 rounded-lg transition-colors shadow-sm flex items-center justify-center gap-2 mt-2"
                    >
                      <KeyRound size={16} />
                      <span>{loadingConfig ? "A ATUALIZAR..." : "ATUALIZAR PALAVRA-PASSE"}</span>
                    </button>
                  </form>
                </div>

                {/* Dica de Segurança */}
                <div className="bg-sky/10 border border-sky/30 rounded-xl p-5 space-y-2 text-xs">
                  <h5 className="font-bold text-navy-900 flex items-center gap-1.5">
                    <ShieldCheck size={16} className="text-sky" /> Dica de Segurança
                  </h5>
                  <p className="text-navy-900/80 leading-relaxed">
                    Utilize uma palavra-passe forte contendo letras, números e caracteres especiais. Nunca partilhe a sua senha com terceiros.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECÇÃO: MATERIAL DE ESTUDO POR CURSO */}
        {(section.startsWith("curso-") || section === "materiais") && (
          <div className="p-4 sm:p-5 space-y-5">

            {/* Barra de Pesquisa */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative sm:w-72">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-navy-900/40"
                />
                <input
                  type="text"
                  placeholder="Pesquisar por cadeira, matéria ou docente…"
                  value={termoBusca}
                  onChange={(e) => setTermoBusca(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-navy-100 rounded text-sm text-navy-900 focus:outline-none focus:border-sky transition-colors"
                />
              </div>

              <Select
                value={cadeiraActiva}
                onChange={(e) => setCadeiraFiltro(e.target.value)}
                aria-label="Cadeira"
                className="w-full sm:w-56 appearance-none bg-white border border-navy-100 rounded py-2.5 pl-3 pr-10 text-sm text-navy-900 focus:outline-none focus:border-sky"
                style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23162a4a' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")", backgroundRepeat: "no-repeat", backgroundPosition: "right 12px center" }}
              >
                {cadeirasDaLista
                  .map((c) => (
                    <option key={c.id} value={slugify(c.nome)}>
                      {c.nome}
                    </option>
                  ))}
              </Select>

              <div className="sm:ml-auto flex items-center gap-1 bg-white px-0 h-9 border border-navy-100 rounded">
                <button
                  type="button"
                  onClick={() => setFiltroTipo("todos")}
                  className={`!h-[34px] !min-h-0 px-3 py-1.5 text-xs font-bold rounded transition-colors ${filtroTipo === "todos"
                    ? "bg-sky/20 text-navy-900"
                    : "text-navy-900/60 hover:text-navy-900"
                    }`}
                >
                  Todos
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroTipo("livro")}
                  className={`!h-[34px] !min-h-0 px-3 py-1.5 text-xs font-bold rounded transition-colors ${filtroTipo === "livro"
                    ? "bg-sky/20 text-navy-900"
                    : "text-navy-900/60 hover:text-navy-900"
                    }`}
                >
                  Livros
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroTipo("link")}
                  className={`!h-[34px] !min-h-0 px-3 py-1.5 text-xs font-bold rounded transition-colors ${filtroTipo === "link"
                    ? "bg-sky/20 text-navy-900"
                    : "text-navy-900/60 hover:text-navy-900"
                    }`}
                >
                  Links
                </button>
              </div>
            </div>

            {/* Ficheiros por Cadeira */}
            {loading ? (
              <div className="bg-white border border-navy-100 p-8 text-center text-sm text-navy-900/60">
                A carregar materiais de estudo…
              </div>
            ) : materiaisFiltrados.length === 0 ? (
              <div className="bg-white border border-navy-100 p-12 text-center">
                <BookOpen size={36} className="mx-auto text-navy-900/30 mb-3" />
                <p className="text-sm md:text-base font-serif font-bold text-navy-900">
                  Nenhum material disponível
                </p>
                <p className="mt-1 text-sm text-navy-900/60">
                  Ainda não há materiais partilhados para esta cadeira
                </p>
              </div>
            ) : (
              <div className="bg-white border border-navy-100 rounded shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-navy-100 bg-cream/70 flex items-center justify-between gap-3">
                      <h3 className="font-serif text-lg font-bold text-navy-900">
                        {cadeirasCurriculo.find((c) => slugify(c.nome) === cadeiraActiva)?.nome}
                      </h3>
                      <span className="shrink-0 text-xs font-bold text-navy-900/50 bg-white px-2.5 py-1 rounded border border-navy-100">
                        {materiaisFiltrados.length} {materiaisFiltrados.length === 1 ? "recurso" : "recursos"}
                      </span>
                    </div>
                    <ul className="divide-y divide-navy-100">
                      {materiaisFiltrados.map((m) => (
                        <li
                          key={m.id}
                          className="px-4 py-2 hover:bg-cream/40 transition-colors flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <FileText size={16} className="text-sky shrink-0" />
                            {m.tipo !== "outro" && (
                              <span className="shrink-0 px-2 py-0.5 bg-sky/10 text-sky text-[10px] font-bold uppercase tracking-wider rounded">
                              {labelTipoMaterial(m.tipo)}
                            </span>
                            )}
                            <h4 className="font-serif !text-[length:var(--texto)] font-bold text-navy-900 truncate">{m.titulo}</h4>
                            <span className="hidden md:inline text-xs text-navy-900/55 truncate shrink-0">
                              {m.autor || "ESJ Docência"}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {m.tipo === "link" || !m.ficheiro.includes("/storage/v1/object/") ? (
                              <a
                                href={m.ficheiro}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="botao-card inline-flex items-center gap-1.5 whitespace-nowrap bg-navy-900 hover:bg-sky text-white text-xs font-bold px-3 rounded transition-colors"
                              >
                                <ExternalLink size={14} />
                                <span>Abrir link</span>
                              </a>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setLer(m)}
                                  className="botao-card inline-flex items-center gap-1.5 whitespace-nowrap bg-navy-900 hover:bg-sky text-white text-xs font-bold px-3 rounded transition-colors"
                                >
                                  <Eye size={14} />
                                  <span>Ler</span>
                                </button>
                                <a
                                  href={m.ficheiro}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="botao-card inline-flex items-center gap-1.5 whitespace-nowrap border border-navy-100 hover:border-sky text-navy-900 text-xs font-semibold px-3 rounded transition-colors"
                                >
                                  <Download size={14} />
                                  <span>Baixar</span>
                                </a>
                              </>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
              </div>
            )}
          </div>
        )}

        {/* SECÇÃO: CADEIRAS & DOCENTES LECCIONADORES */}
        {section === "cadeiras" && (
          <div className="p-4 sm:p-5 space-y-5">
            {/* Barra dos selectores, como no painel do docente */}
            <div className="-mx-4 sm:-mx-5 -mt-4 sm:-mt-5 bg-white border-b border-navy-100 !px-4 sm:!px-5 py-3 !pb-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              <label className="block">
                <span className="block text-xs font-bold text-navy-900 mb-1.5">Ano</span>
                <Select className="esj-field" value={anoSelecionado} onChange={(e) => {
                  const ano = Number(e.target.value) as 1 | 2 | 3 | 4;
                  setAnoSelecionado(ano);
                  guardarConsulta(ano, semestreSelecionado);
                }}>
                  {[1, 2, 3, 4].map((a) => (
                    <option key={a} value={a}>{a}º Ano</option>
                  ))}
                </Select>
              </label>
              <label className="block">
                <span className="block text-xs font-bold text-navy-900 mb-1.5">Semestre</span>
                <Select className="esj-field" value={semestreSelecionado} onChange={(e) => {
                  setSemestreSelecionado(Number(e.target.value));
                  guardarConsulta(anoSelecionado, Number(e.target.value));
                }}>
                  <option value={1}>1º Semestre</option>
                  <option value={2}>2º Semestre</option>
                </Select>
              </label>
              <label className="block">
                <span className="block text-xs font-bold text-navy-900 mb-1.5">Regime</span>
                {/* Com o regime confirmado na conta, o estudante não o troca */}
                <Select className="esj-field" value={regime} disabled={Boolean(perfil?.regime)} onChange={(e) => setRegime(e.target.value as RegimeCurso)}>
                  <option value="diurno">Laboral</option>
                  <option value="pos-laboral">Pós-Laboral</option>
                </Select>
              </label>
            </div>

            <div className="bg-white border border-navy-100">
              <div className="bg-navy-100/60 border-b border-navy-100 px-4 py-3">
                <h3 className="titulo-cadeira font-serif font-bold text-navy-900">
                  Plano de Estudos do Curso — {CURSOS_DOCENCIA.find((c) => c.slug === curso)?.titulo}
                </h3>
                <p className="mt-0.5 text-xs text-navy-900/60">Docente leccionador e planos analíticos por cadeira</p>
              </div>

              {!cadeirasCurriculo.some((c) => c.ano === anoSelecionado && c.semestre === semestreSelecionado) ? (
                <p className="text-sm text-navy-900/60 p-4">Sem cadeiras cadastradas neste ano e semestre</p>
              ) : (
                <div className="space-y-4 p-4">
                  {cadeirasCurriculo.filter((c) => c.ano === anoSelecionado && c.semestre === semestreSelecionado).map((cad) => {
                    const plano = (materiais ?? []).find(
                      (m) => m.curso === curso && (!m.regime || m.regime === regime) && m.cadeiraSlug === slugify(cad.nome) && /^plano anal[ií]tico/i.test(m.titulo)
                    );
                    return (
                    <div
                      key={cad.id}
                      className="p-5 border border-navy-100 rounded bg-cream/30 hover:border-sky transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 bg-navy-900 text-white text-[10px] font-bold rounded">
                            {cad.codigo}
                          </span>
                          <span className="text-xs font-bold text-sky">
                            {cad.ano}º Ano · {cad.semestre}º Semestre
                          </span>
                        </div>
                        <h4 className="font-serif font-bold !text-[length:var(--texto)] text-navy-900">{cad.nome}</h4>
                        <p className="text-xs text-navy-900/70">
                          Docente Responsável: <strong className="text-navy-900">{cad.docente}</strong>
                          {cad.docenteEmail && ` (${cad.docenteEmail})`}
                        </p>
                        {cad.descricao && <p className="text-xs text-navy-900/55 mt-1">{cad.descricao}</p>}
                      </div>

                      <div className="shrink-0">
                        {plano ? (
                          <button
                            type="button"
                            onClick={() => setLer(plano)}
                            className="botao-card inline-flex items-center gap-1.5 bg-leaf hover:bg-crimson text-white text-xs font-bold px-4 py-2.5 rounded transition-colors shadow-sm"
                          >
                            <FileText size={15} />
                            <span>Plano Analítico (PDF)</span>
                          </button>
                        ) : cad.planoAnaliticoUrl ? (
                          <a
                            href={cad.planoAnaliticoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="botao-card inline-flex items-center gap-1.5 bg-leaf hover:bg-crimson text-white text-xs font-bold px-4 py-2.5 rounded transition-colors shadow-sm"
                          >
                            <FileText size={15} />
                            <span>Plano Analítico (PDF)</span>
                          </a>
                        ) : (
                          <span className="text-xs text-navy-900/40 italic">Plano analítico pendente</span>
                        )}
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SECÇÃO: PAUTAS ELETRÓNICAS E RESULTADOS */}
        {section === "pautas" && (
          <div className="p-4 sm:p-5 space-y-5">
            {/* Barra dos selectores, como no painel do docente */}
            <div className="-mx-4 sm:-mx-5 -mt-4 sm:-mt-5 bg-white border-b border-navy-100 !px-4 sm:!px-5 py-3 !pb-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:items-end">
              <label className="block lg:col-span-2">
                <span className="block text-xs font-bold text-navy-900 mb-1.5">Cadeira</span>
                <Select
                  value={cadeiraPautaCodigo}
                  onChange={(e) => setCadeiraPautaCodigo(e.target.value)}
                  className="esj-field"
                >
                  {cadeirasCurriculo.map((c) => (
                    <option key={c.codigo} value={c.codigo}>
                      {c.nome} ({c.codigo})
                    </option>
                  ))}
                </Select>
              </label>
              <div className="flex flex-col lg:col-span-3 lg:items-end">
                {cadeiraPautaInfo && (
                  <button
                    type="button"
                    disabled={!pautaCadeiraAtual?.some((l) => l.publicado)}
                    onClick={() =>
                      exportarEpautaPDF(
                        montarEpauta(
                          curso,
                          CURSOS_DOCENCIA.find((c) => c.slug === curso)?.titulo || "Jornalismo",
                          regime,
                          cadeiraPautaInfo,
                          pautaCadeiraAtual ?? []
                        )
                      )
                    }
                    className="inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap bg-navy-900 hover:bg-sky text-white text-xs font-bold px-4 rounded transition-colors shadow-sm disabled:opacity-40 lg:justify-self-end"
                  >
                    <Printer size={16} />
                    <span>Descarregar Pauta (PDF)</span>
                  </button>
                )}
              </div>
            </div>

            <div className="bg-white border border-navy-100">
              {cadeiraPautaInfo && (
                <div className="bg-navy-100/60 border-b border-navy-100 px-4 py-3">
                  <h3 className="titulo-cadeira font-serif font-bold text-navy-900">{cadeiraPautaInfo.nome}</h3>
                  <p className="mt-0.5 text-xs text-navy-900/60">
                    {cadeiraPautaInfo.codigo} · {cadeiraPautaInfo.docente} · {cadeiraPautaInfo.ano}º Ano · {cadeiraPautaInfo.semestre}º Semestre
                  </p>
                </div>
              )}

              {carregandoPauta ? (
                <div className="p-8 text-center text-sm text-navy-900/60">A carregar pauta…</div>
              ) : estadoLigacao === "pendente" || estadoLigacao === "recusado" ? (
                <div className="p-8 text-center bg-cream/40">
                  <p className="text-sm font-bold text-navy-900">
                    {estadoLigacao === "pendente" ? "Aguarda aprovação da secretaria" : "O pedido foi recusado"}
                  </p>
                  <p className="text-xs text-navy-900/60 mt-1">
                    {estadoLigacao === "pendente"
                      ? "A pauta fica disponível depois de a secretaria confirmar o seu número de estudante"
                      : "Contacte a Secretaria Académica para confirmar o seu número de estudante"}
                  </p>
                </div>
              ) : bloqueioDivida ? (
                <div className="p-8 text-center bg-crimson/5">
                  <p className="text-sm font-bold text-crimson">Não pode ver a pauta</p>
                  <p className="text-xs text-navy-900/70 mt-1">
                    Tem propinas por pagar. Regularize a situação na Secretaria Académica para voltar a ver a pauta
                  </p>
                </div>
              ) : !pautaCadeiraAtual || pautaCadeiraAtual.length === 0 ? (
                <div className="p-8 text-center bg-cream/40">
                  <ClipboardList size={28} className="mx-auto text-navy-900/30 mb-2" />
                  <p className="text-sm font-bold text-navy-900">Ainda não há notas lançadas</p>
                  <p className="text-xs text-navy-900/60 mt-1">
                    A frequência aparece aqui assim que o docente a lança
                  </p>
                </div>
              ) : (
                <>
                <div className="overflow-x-auto">
                  <table className="pauta-tabela w-full min-w-[720px] text-left text-xs text-navy-900 border-collapse">
                    <thead>
                      <tr className="bg-cream/70 border-b border-navy-100 text-[11px] font-bold uppercase tracking-wider text-navy-900/70">
                        <th className="px-2 py-2.5 whitespace-nowrap w-10 text-center border-r border-navy-100/60">Nº</th>
                        <th className="px-2 py-2.5 whitespace-nowrap border-r border-navy-100/60">Nº Estudante</th>
                        <th className="px-2 py-2.5 whitespace-nowrap border-r border-navy-100/60">Nome completo</th>
                        <th className="px-3 py-2.5 text-center">Teste 1</th>
                        <th className="px-3 py-2.5 text-center">Teste 2</th>
                        <th className="px-3 py-2.5 text-center">Trabalho</th>
                        <th className="px-3 py-2.5 text-center">Exame</th>
                        <th className="px-3 py-2.5 text-center">Média final</th>
                        <th className="px-3 py-2.5 text-center">Resultado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-navy-100">
                      {pautaCadeiraAtual.map((e, idx) => {
                        const eEu = perfil?.id === e.estudanteId;
                        const { apelido, nome } = separarNome(e.nomeEstudante);
                        return (
                          <tr
                            key={e.id}
                            className={`transition-colors ${eEu ? "bg-sky/15 font-bold" : idx % 2 === 1 ? "bg-slate-100/70" : "bg-white"
                              }`}
                          >
                            <td className="px-2 py-2 text-center text-navy-900/50 font-mono border-r border-navy-100/60">{idx + 1}</td>
                            <td className="px-2 py-2 font-mono font-bold text-sky border-r border-navy-100/60">{e.numeroEstudante}</td>
                            <td className="px-2 py-2 border-r border-navy-100/60">{apelido.toUpperCase()}, {nome} {eEu && "(Você)"}</td>
                            <td className="px-3 py-2 text-center">{e.teste1?.toFixed(1) ?? "-"}</td>
                            <td className="px-3 py-2 text-center">{e.teste2?.toFixed(1) ?? "-"}</td>
                            <td className="px-3 py-2 text-center">{e.trabalho?.toFixed(1) ?? "-"}</td>
                            <td className="px-3 py-2 text-center">{e.exameNormal?.toFixed(1) ?? "-"}</td>
                            <td className="px-3 py-2 text-center font-bold text-navy-900">{e.mediaFinal?.toFixed(1) ?? "-"}</td>
                            <td
                              className={`px-3 py-2 text-center whitespace-nowrap font-semibold ${e.resultado === "Aprovado" ? "text-leaf" : e.resultado === "Reprovado" || e.resultado === "Excluído" ? "text-crimson" : "text-amber-600"}`}
                            >
                              {e.resultado}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                </>
              )}
            </div>
          </div>
        )}

        {section === "propinas" && (
          <div className="p-4 sm:p-5">
            <Propinas regime={regime} regularizado={perfil?.regularizado !== false} />
          </div>
        )}

        {/* SECÇÃO: CALENDÁRIO ACADÉMICO DETALHADO */}
        {section === "calendario" && (
          <div className="p-4 sm:p-5 space-y-5">
            <div className="bg-white border border-navy-100 rounded-lg p-6 shadow-sm">
              <h3 className="font-serif font-bold text-lg lg:text-xl text-navy-900 mb-1">
                Calendário Académico Oficial {calendario.anoLectivo}
              </h3>
              <p className="text-xs text-navy-900/60 mb-6">
                Feriados, exames, festivais e períodos de férias do ano lectivo da ESJ.
              </p>

              <div className="grid sm:grid-cols-2 gap-4">
                {calendario.eventos.map((ev) => {
                  const cat = labelCategoriaCalendario(ev.categoria);
                  return (
                    <div
                      key={ev.id}
                      className={`p-4 border rounded transition-colors ${ev.destaque ? "bg-cream/40 border-navy-200" : "bg-white border-navy-100"
                        }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className={`px-2 py-0.5 text-[10px] font-bold border rounded ${cat.bg} ${cat.color}`}>
                          {cat.label}
                        </span>
                        <span className="text-xs font-bold text-navy-900/70">{ev.dataRepresentativa}</span>
                      </div>
                      <h4 className="font-serif font-bold text-navy-900 text-base">{ev.titulo}</h4>
                      {ev.descricao && <p className="text-xs text-navy-900/60 mt-1">{ev.descricao}</p>}
                      {ev.consideracaoEsj && (
                        <div className="mt-3 pt-3 border-t border-navy-100/80">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-sky mb-1">
                            Para estudantes da ESJ
                          </p>
                          <p className="text-xs text-navy-900/80 leading-relaxed">{ev.consideracaoEsj}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* SECÇÃO: DOCUMENTOS — MINUTAS & REQUERIMENTOS */}
        {(section === "doc-minutas" || section === "doc-requerimentos") && (
          <div className="p-4 sm:p-5 space-y-5">
            {section === "doc-minutas" && <MinutasEstudante key={minutaPedida} inicial={minutaPedida} />}
            <div className="bg-white border border-navy-100 rounded-lg p-6 shadow-sm">
              <h3 className="font-serif font-bold text-lg lg:text-xl text-navy-900 mb-2">
                Documentos Académicos — {section === "doc-minutas" ? "Minutas" : "Requerimentos"}
              </h3>
              <p className="text-xs text-navy-900/60 mb-6">
                Modelos de cartas e formulários oficiais para submissão na Secretaria Académica
              </p>

              <div className="space-y-4">
                <Link
                  href="/minutas"
                  className="block p-5 border border-navy-100 rounded hover:border-sky transition-colors bg-cream/30"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <FileText size={24} className="text-sky shrink-0" />
                    <ExternalLink size={16} className="text-sky shrink-0" />
                  </div>
                  <h4 className="font-serif font-bold text-navy-900 text-base">Minutas de Requerimento Geral</h4>
                  <p className="text-xs text-navy-900/60 mt-0.5">Modelos de declaração de frequência, pedido de revisão de provas e anulação</p>
                </Link>

                <Link
                  href="/regulamentos"
                  className="block p-5 border border-navy-100 rounded hover:border-sky transition-colors bg-cream/30"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <BookOpen size={24} className="text-leaf shrink-0" />
                    <ExternalLink size={16} className="text-leaf shrink-0" />
                  </div>
                  <h4 className="font-serif font-bold text-navy-900 text-base">Regulamentos Académicos e Normas</h4>
                  <p className="text-xs text-navy-900/60 mt-0.5">Estatuto do estudante, avaliação pedagógica e regime disciplinar</p>
                </Link>
              </div>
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
      </main>
    </div>
  );
}
