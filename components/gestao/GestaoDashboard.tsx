"use client";

import { semestreDeCalendario } from "@/lib/propinas";
import ListasAnteriores, { ANOS_NO_MENU } from "@/components/gestao/ListasAnteriores";
import AbrirNoPainel from "@/components/AbrirNoPainel";
import { apelidoNome } from "@/lib/admissao";
import { apagarCache } from "@/lib/cache-local";
import useLarguraLateral from "@/components/useLarguraLateral";

import MenuUtilizador from "@/components/MenuUtilizador";

import { useRouter } from "next/navigation";
import { voltarSeImpersonar } from "@/lib/impersonar-cliente";
import CalendarioPublico, { contarPalavras } from "@/components/CalendarioPublico";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useLayoutEffect, CSSProperties, FormEvent, KeyboardEvent, useEffect, useState } from "react";
import { Search, AlertTriangle, Bell, Book, BookOpen, BookPlus, Calendar, CalendarCheck, CalendarDays, ChevronUp, ClipboardList, Copy, ExternalLink, Eye, FileText, GraduationCap, Image as ImageIcon, Images, KeyRound, Plus, UserRound, ChevronDown, LayoutDashboard, Mail, Menu, Newspaper, PanelLeftClose, PanelLeftOpen, ScrollText, Send, Share2, ShieldCheck, Trash2, Upload, UserCheck, UserPlus, Users, Video, LogOut, X, Briefcase, CheckCircle2, MessageSquare, LayoutGrid, Ban, BarChart3, Hourglass, PauseCircle, Megaphone, Play, Wallet, History, Smartphone, Archive } from "lucide-react";
import {
  DEFAULT_CALENDARIO,
  loadCalendario,
  type Calendario,
} from "@/lib/calendario";
import {
  type Categoria,
} from "@/lib/publicacao";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import Select from "@/components/Select";
import { COURSES } from "@/lib/inscricao";
import {
  ANO_INSCRICOES,
  ANO_LECTIVO,
  classificacao,
  codigoCurso,
  corResultado,
  cursoPorTitulo,
  CURSOS_POR_NIVEL,
  mediaFinal,
  separarNome,
} from "@/lib/admissao";
import { criarContaEstudante } from "@/lib/estudante-conta";
import {
  cmsError,
  isMissingTable,
  listAnunciosGestao,
  listInscricoesGestao,
  listPautaLigadaACandidaturas,
  listTurmaLigadaACandidaturas,
  savePautaLinha,
  listNewsletterGestao,
  deleteNewsletter,
  listTelefonesInscricoes,
  listVideosGestao,
  listEditaisGestao,
  addEdital,
  updateEdital,
  deleteEdital,
  setEditalVigente,
  publishCalendario,
  addPublicacaoImagem,
  listPublicacoesGestao,
  updatePublicacaoImagem,
  deletePublicacao,
  setPublicacaoDestaque,
  publishVideo,
  updateVideo,
  deleteVideo,
  setVideoPrincipal,
  statsAnoLectivo,
} from "@/lib/cms";
import { SITUACOES_SMS, destEhSubscritores, filtrarPorSituacao, segmentosSms, telemoveisDeContactos, telemoveisUnicos, type AlunoSms, type SituacaoSms } from "@/lib/sms";
import { videoEmbedSrc, videoThumb } from "@/lib/videos";
import { tipoFicheiroEdital } from "@/lib/editais";
import type { CursoBibliotecaCodigo } from "@/lib/producao-cientifica";

// Cada secção do painel só é descarregada quando se abre
// A lista segue o ano lectivo: muda sozinha em Fevereiro
const LISTA_DO_ANO = `Lista ${semestreDeCalendario().anoLectivo}`;
const ANOS_ANTERIORES = Array.from({ length: ANOS_NO_MENU - 1 }, (_, i) => semestreDeCalendario().anoLectivo - i - 1);

const SchemaInstall = dynamic(() => import("@/components/gestao/SchemaInstall"));
const Galeria = dynamic(() => import("@/components/gestao/Galeria"));
const AlbunsGaleria = dynamic(() => import("@/components/gestao/AlbunsGaleria"));
const ImageSelector = dynamic(() => import("@/components/gestao/ImageSelector"));
const RedesSociais = dynamic(() => import("@/components/gestao/noticias/RedesSociais"));
const NoticiasPainel = dynamic(() => import("@/components/gestao/noticias/NoticiasPainel"));
const Documentos = dynamic(() => import("@/components/gestao/Documentos"));
const EventosEsjGestao = dynamic(() => import("@/components/gestao/EventosEsjGestao"));
const ContasDocentes = dynamic(() => import("@/components/gestao/ContasDocentes"));
const ContasEstudantes = dynamic(() => import("@/components/gestao/ContasEstudantes"));
const ContasAdministradores = dynamic(() => import("@/components/gestao/ContasAdministradores"));
const Cadeiras = dynamic(() => import("@/components/gestao/Cadeiras"));
const SituacaoEstudantes = dynamic(() => import("@/components/gestao/SituacaoEstudantes"));
const PropinasGestao = dynamic(() => import("@/components/gestao/PropinasGestao"));
const Accoes = dynamic(() => import("@/components/gestao/Accoes"));
const FichaEstudante = dynamic(() => import("@/components/gestao/FichaEstudante"));
const DocumentosDireccao = dynamic(() => import("@/components/gestao/DocumentosDireccao"));
const EstatisticaEstudantes = dynamic(() => import("@/components/gestao/EstatisticaEstudantes"));
const PautasDirector = dynamic(() => import("@/components/gestao/PautasDirector"));
const MinutasGestao = dynamic(() => import("@/components/gestao/MinutasGestao"));
const PedidosEstudantes = dynamic(() => import("@/components/gestao/PedidosEstudantes"));
const CalendarioAcademicoGestao = dynamic(() => import("@/components/gestao/CalendarioAcademicoGestao"));
const PautasAcademicas = dynamic(() => import("@/components/gestao/PautasAcademicas"));
const PautasFrequencia = dynamic(() => import("@/components/gestao/PautasFrequencia"));
const NewsletterEnvio = dynamic(() => import("@/components/gestao/NewsletterEnvio"));
const FolhaAcademica = dynamic(() => import("@/components/gestao/FolhaAcademica"));
const BibliotecaCientificaGestao = dynamic(() => import("@/components/gestao/BibliotecaCientifica"));

type Section =
  | "painel"
  | "candidaturas"
  | "resultados"
  | "calendario"
  | "calendario-datas"
  | "edital"
  | "noticias"
  | "anuncios"
  | "newsletter"
  | "folha"
  | "eventos"
  | "galeria"
  | "albuns"
  | "videos"
  | "redes"
  | "documentos"
  | "subscritores"
  | "aprovacoes"
  | "cadeiras"
  | "docentes"
  | "estudantes"
  | "administradores"
  | "contas-direccao"
  | "contas-secretaria"
  | "situacao"
  | "propinas"
  | "propinas-confirmar"
  | "propinas-mpesa"
  | "accoes"
  | "dp-anuncios"
  | "dp-comunicados"
  | "est-estatistica"
  | "est-situacao"
  | "lista-1"
  | "lista-2"
  | "lista-3"
  | "arquivo-listas"
  | "est-pautas"
  | "est-desistidos"
  | "est-trancados"
  | "est-falta"
  | "est-defenderam"
  | "bib-jj"
  | "bib-pm"
  | "bib-rp"
  | "bib-bd";

type NavIcon = typeof LayoutDashboard;
// tabs: terceiro nível do menu, mostrado como separadores no topo da página
type NavLeaf = { id: Section; label: string; icon: NavIcon; tabs?: { id: Section; label: string }[] };
type NavGroup = { label: string; icon: NavIcon; children: NavLeaf[] };
type NavEntry = NavLeaf | NavGroup;

function isNavGroup(entry: NavEntry): entry is NavGroup {
  return "children" in entry;
}

const contem = (leaf: NavLeaf, section: Section) => leaf.id === section || !!leaf.tabs?.some((t) => t.id === section);
const folhas = (entries: NavEntry[]) => entries.flatMap((e) => (isNavGroup(e) ? e.children : [e]));

const BIB_SECTION: Record<
  "bib-jj" | "bib-pm" | "bib-rp" | "bib-bd",
  CursoBibliotecaCodigo
> = {
  "bib-jj": "JJ",
  "bib-pm": "PM",
  "bib-rp": "RP",
  "bib-bd": "BD",
};

function isBibSection(section: Section): section is keyof typeof BIB_SECTION {
  return section in BIB_SECTION;
}

/** Mesmo fundo da zona da conta (avatar) no fundo da barra lateral. */
const SIDEBAR_MUTED = "bg-black/20";

// A área do Director Pedagógico: o que ele assina e publica
const DIRECCAO: NavGroup = {
  label: "Direcção",
  icon: Briefcase,
  children: [
    { id: "dp-anuncios", label: "Anúncios", icon: Megaphone },
    { id: "dp-comunicados", label: "Comunicados", icon: ScrollText },
  ],
};

const NAV: NavEntry[] = [
  { id: "painel", label: "Painel", icon: LayoutDashboard },
  {
    label: "Ano lectivo",
    icon: GraduationCap,
    children: [
      { id: "calendario", label: "Resumo do Calendário", icon: Calendar },
      { id: "calendario-datas", label: "Calendário Académico", icon: CalendarCheck },
      { id: "edital", label: "Edital", icon: FileText },
      { id: "arquivo-listas", label: "Arquivo de listas", icon: Archive },
    ],
  },
  DIRECCAO,
  {
    label: "Secretaria",
    icon: UserCheck,
    children: [
      { id: "situacao", label: "Pedidos", icon: ClipboardList },
      { id: "anuncios", label: "Interacção", icon: MessageSquare },
    ],
  },
  {
    label: "Propinas",
    icon: Wallet,
    children: [
      { id: "propinas", label: "Pagamentos", icon: Wallet },
      { id: "propinas-confirmar", label: "Por confirmar", icon: ClipboardList },
      { id: "propinas-mpesa", label: "Pagos por M-Pesa", icon: Smartphone },
    ],
  },
  {
    label: "Estudante",
    icon: UserRound,
    children: [
      { id: "est-situacao", label: LISTA_DO_ANO, icon: UserCheck },
      ...ANOS_ANTERIORES.map((a, i) => ({ id: `lista-${i + 1}` as Section, label: `Lista ${a}`, icon: History })),
      { id: "est-estatistica", label: "Estatística", icon: BarChart3 },
      { id: "est-desistidos", label: "Desistidos", icon: Ban },
      { id: "est-trancados", label: "Trancaram a inscrição", icon: PauseCircle },
      { id: "est-falta", label: "Falta defender", icon: Hourglass },
      { id: "est-defenderam", label: "Defenderam", icon: CheckCircle2 },
    ],
  },
  {
    label: "Docência",
    icon: BookOpen,
    children: [
      { id: "cadeiras", label: "Cadeiras", icon: BookPlus },
      { id: "resultados", label: "Pautas", icon: ClipboardList },
      { id: "est-pautas", label: "Pautas publicadas", icon: ClipboardList },
    ],
  },
  {
    label: "Biblioteca",
    icon: Book,
    children: [
      { id: "bib-jj", label: "Jornalismo", icon: Book },
      { id: "bib-pm", label: "Publicidade e Marketing", icon: Book },
      { id: "bib-rp", label: "Relações Públicas", icon: Book },
      { id: "bib-bd", label: "Biblioteconomia e Documentação", icon: Book },
    ],
  },
  {
    label: "Publicações",
    icon: LayoutGrid,
    children: [
      { id: "noticias", label: "Notícias", icon: Newspaper },
      { id: "newsletter", label: "Newsletter", icon: Mail },
      { id: "folha", label: "Folha académica", icon: ScrollText },
      { id: "eventos", label: "Eventos", icon: CalendarDays },
      { id: "videos", label: "Vídeos", icon: Video },
      { id: "redes", label: "Redes sociais", icon: Share2 },
      { id: "albuns", label: "Álbum", icon: Images },
      { id: "galeria", label: "Imagens", icon: ImageIcon },
      { id: "documentos", label: "Documentos", icon: FileText },
    ],
  },
  {
    label: "Contas",
    icon: Users,
    children: [
      { id: "estudantes", label: "Estudantes", icon: Users },
      { id: "docentes", label: "Docentes", icon: GraduationCap },
      { id: "contas-direccao", label: "Direcção", icon: Briefcase },
      { id: "contas-secretaria", label: "Secretaria", icon: UserCheck },
      { id: "administradores", label: "Administradores", icon: ShieldCheck },
      { id: "subscritores", label: "Subscritores", icon: Mail },
    ],
  },
  { id: "accoes", label: "Acções", icon: History },
];

const NAV_DIRECTOR: NavEntry[] = [
  DIRECCAO,
  {
    label: "Ano lectivo",
    icon: GraduationCap,
    children: [
      { id: "calendario-datas", label: "Calendário Académico", icon: CalendarCheck },
    ],
  },
  { label: "Estudante", icon: UserRound, children: [{ id: "est-situacao", label: LISTA_DO_ANO, icon: UserCheck }, { id: "est-estatistica", label: "Estatística", icon: BarChart3 }] },
  { label: "Docência", icon: BookOpen, children: [{ id: "cadeiras", label: "Cadeiras", icon: BookPlus }, { id: "aprovacoes", label: "Pautas", icon: ClipboardList }, { id: "docentes", label: "Docentes", icon: GraduationCap }] },
];

// O menu da Direcção tem as suas pautas (as de assinar), que o do administrador não tem
function sectionLabel(section: Section, menu: NavEntry[]): string {
  return folhas(menu).find((leaf) => contem(leaf, section))?.label ?? "";
}

function groupOf(section: Section, menu: NavEntry[]): NavGroup | undefined {
  return menu.find((entry): entry is NavGroup => isNavGroup(entry) && entry.children.some((c) => contem(c, section)));
}

export default function GestaoDashboard({ ficha: fichaDaRota, secaoInicial }: { ficha?: string; secaoInicial?: string }) {
  const router = useRouter();
  // A ficha abre dentro do painel: muda só o endereço, o painel fica como está
  const [ficha, setFicha] = useState(fichaDaRota);
  const abrirFicha = (numero: string) => {
    window.history.pushState(null, "", `/gestao/estudante/${encodeURIComponent(numero)}`);
    setFicha(numero);
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    const aoVoltar = () => {
      const m = window.location.pathname.match(/^\/gestao\/estudante\/([^/]+)/);
      setFicha(m ? decodeURIComponent(m[1]) : undefined);
    };
    window.addEventListener("popstate", aoVoltar);
    return () => window.removeEventListener("popstate", aoVoltar);
  }, []);
  const [section, setSection] = useState<Section>(ficha ? "est-situacao" : secaoInicial === "dp" || secaoInicial === "direccao" ? "aprovacoes" : "painel");
  const [pautasTab, setPautasTab] = useState<"pautas" | "frequencia" | "candidatura">("pautas");
  // O Director Pedagógico só tem as pautas por aprovar
  const [director, setDirector] = useState(secaoInicial === "dp");
  // Área da conta (direccao | secretaria); sem área, administrador com tudo
  const [area, setArea] = useState<string | null>(secaoInicial === "dp" ? "direccao" : secaoInicial === "direccao" || secaoInicial === "secretaria" ? secaoInicial : null);
  // A Direcção só vê o menu da Direcção; a Secretaria vê tudo menos a Direcção
  const soDireccao = director || area === "direccao";
  const menu = soDireccao ? NAV_DIRECTOR : area === "secretaria" ? NAV.filter((e) => e !== DIRECCAO && !("id" in e && e.id === "accoes")) : NAV;
  const nomePainel = director ? "Director Pedagógico" : area === "direccao" ? "Direcção" : area === "secretaria" ? "Secretaria académica" : "Administração";
  const [estudantesTab, setEstudantesTab] = useState<"pedidos" | "minutas" | "situacao">("pedidos");
  const [pesquisaSituacao, setPesquisaSituacao] = useState("");
  const [note, setNote] = useState("");
  const [porConfirmar, setPorConfirmar] = useState(0);
  // Aviso no menu: comprovativos à espera da secretaria
  useEffect(() => {
    fetch("/api/propinas?pendentes=1", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((c) => c && setPorConfirmar(c.total))
      .catch(() => {});
  }, []);
  const [needsSchema, setNeedsSchema] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { aside, largura, aArrastar, alca } = useLarguraLateral("esj-gestao-lateral", isCollapsed);
  // Largura da barra lateral: arrasta-se pela borda direita e fica guardada.
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [smsBloqueado, setSmsBloqueado] = useState<{ telefones: string[] } | null>(null);
  /** Separador em que a Newsletter abre: «agenda» quando se vem de «Definir horário» */
  const [abaNewsletter, setAbaNewsletter] = useState<"news" | "agenda">("news");
  const [eventosTab, setEventosTab] = useState<"conferencia" | "semana" | "coloquio" | "livro">(
    "coloquio"
  );
  // Filtro inicial da lista de estudantes quando se chega lá a partir de uma
  // cadeira específica na lista de docentes (ver comentário em verEstudantesCadeira).
  const [filtroEstudantesInicial, setFiltroEstudantesInicial] = useState<{ curso: string; ano: number } | null>(
    null
  );

  // Ligação «Ligar as redes sociais» do formulário de notícia: abre directamente essa secção
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("seccao") === "redes") setSection("redes");
  }, []);

  useEffect(() => {
    const active = groupOf(section, menu);
    if (active) setOpenGroup(active.label);
  }, [section]);

  // Escolher no menu fecha a ficha
  const fecharFicha = () => {
    window.history.pushState(null, "", "/gestao");
    setFicha(undefined);
  };

  // Clicar no cabeçalho de um grupo abre-o e navega logo para o seu
  // primeiro item — o chevron, à parte, só expande/colapsa sem navegar.
  const goToGroup = (label: string, firstId: Section) => {
    setSmsBloqueado(null);
    setFiltroEstudantesInicial(null);
    setOpenGroup(label);
    sessionStorage.setItem("esj-seccao", firstId);
    if (ficha) fecharFicha();
    setSection(firstId);
    setIsMobileMenuOpen(false);
  };

  const toggleGroupOnly = (label: string) => {
    setOpenGroup((prev) => (prev === label ? null : label));
  };

  const goToLeaf = (id: Section) => {
    // Escolher outro menu fecha o que estava aberto
    setOpenGroup(groupOf(id, menu)?.label ?? null);
    setSmsBloqueado(null);
    setFiltroEstudantesInicial(null);
    sessionStorage.setItem("esj-seccao", id);
    if (ficha) fecharFicha();
    setSection(id);
    setIsMobileMenuOpen(false);
  };

  // Clicar numa cadeira na lista de docentes leva à lista de estudantes já
  // filtrada por curso + ano dessa cadeira (turma_estudantes não guarda a
  // cadeira em si, só curso/regime/ano — é a mesma turma usada na pauta do docente).
  const verEstudantesCadeira = (curso: string, ano: number) => {
    setFiltroEstudantesInicial({ curso, ano });
    setSection("estudantes");
  };

  // Antes de a página ser pintada, para não se ver o painel inicial antes da secção certa
  useLayoutEffect(() => {
    // Depois de a página se recarregar (sozinha ou à mão): volta onde estava, não ao painel inicial
    const seccao = sessionStorage.getItem("esj-seccao") as Section | null;
    const recarregada =
      (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "reload" ||
      Date.now() - Number(sessionStorage.getItem("esj-recarregou") || 0) < 30000;
    const voltar = ficha ? null : (sessionStorage.getItem("esj-voltar") as Section | null);
    if (voltar) sessionStorage.removeItem("esj-voltar");
    const repor = voltar ?? (!ficha && recarregada ? seccao : null);
    if (repor) {
      setSection(repor);
      if (repor === "situacao") setEstudantesTab("situacao");
      const grupo = NAV.find((e) => isNavGroup(e) && e.children.some((c) => contem(c, repor)));
      if (grupo && isNavGroup(grupo)) setOpenGroup(grupo.label);
    }
    try {
      const supabase = createBrowserSupabase();
      void supabase
        .from("noticias")
        .select("slug")
        .limit(1)
        .then(({ error }) => {
          if (error && isMissingTable(error)) setNeedsSchema(true);
        });
      void supabase.auth.getUser().then(({ data }) => {
        if (data.user?.email) setUserEmail(data.user.email);
        const dp = data.user?.app_metadata?.esj_dp === true;
        const areaConta = String(data.user?.app_metadata?.esj_area || "") || null;
        setArea(areaConta);
        if (dp) setDirector(true);
        if ((dp || areaConta === "direccao") && !repor && !ficha) setSection("aprovacoes");
      });
    } catch {
      /* env em falta */
    }
  }, []);

  const showNote = (msg: string) => {
    const limpo = msg.replace(/\s+/g, " ").trim();
    setNote(limpo.length > 180 ? `${limpo.slice(0, 177)}…` : limpo);
    window.setTimeout(() => setNote(""), 4200);
  };

  const sair = async () => {
    if (await voltarSeImpersonar()) return;
    try {
      const supabase = createBrowserSupabase();
      apagarCache("pauta:");
      await supabase.auth.signOut();
    } catch {
      /* env em falta */
    }
    window.location.href = "/";
  };

  return (
    <div className="gestao-painel min-h-screen bg-cream">
      {/* Barra móvel */}
      <header className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-navy-900 border-b border-white/10 z-[80] flex items-center justify-between px-4">
        <span className="flex items-center gap-2.5 overflow-hidden">
          <Image
            src="/esj-logo-mark.webp"
            alt="ESJ"
            width={32}
            height={32}
            className="h-8 w-8 object-contain rounded-sm shrink-0"
          />
          <span className="font-serif font-bold text-white !text-[15px] truncate">Área de gestão</span>
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <MenuUtilizador email={userEmail} onPainel={() => goToLeaf("painel")} onSair={sair} />
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((v) => !v)}
            aria-label="Menu"
            className="p-2 text-white/80 hover:text-white"
          >
            {isMobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>

      {isMobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/60 z-[70]"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      <aside
        ref={aside}
        style={{ "--lateral": `${largura}px` } as CSSProperties}
        className={`fixed inset-y-0 left-0 z-[80] lg:z-30 bg-navy-900 text-white border-r border-white/10 flex flex-col transition-all duration-300 transform
          ${isCollapsed ? "w-20" : "w-[var(--lateral)]"} ${aArrastar ? "!transition-none select-none" : ""}
          ${isMobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div
          className={`flex items-center gap-3 h-16 shrink-0 border-b border-white/10 transition-all ${
            isCollapsed ? "justify-center px-2" : "px-5"
          }`}
        >
          <Image
            src="/esj-logo-mark.webp"
            alt="ESJ"
            width={40}
            height={40}
            className="h-10 w-10 object-contain rounded-sm shrink-0"
          />
          {!isCollapsed && (
            <div className="overflow-hidden min-w-0">
              <p className="font-serif font-bold leading-tight truncate">Área de gestão</p>
              <p className="text-[11px] text-white/50 truncate">{nomePainel}</p>
            </div>
          )}
        </div>

        <nav className="flex-1 pb-4 overflow-y-auto">
          {menu.map((entry) => {
            if (!isNavGroup(entry)) {
              const { id, label, icon: Icon } = entry;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => goToLeaf(id)}
                  title={label}
                  className={`w-full flex items-center gap-3 text-sm leading-snug text-left transition-colors ${
                    isCollapsed ? "justify-center px-0 py-2.5" : "px-5 py-2.5"
                  } ${
                    section === id
                      ? "relative bg-sky/10 text-sky-300 font-bold border-l-2 border-transparent before:absolute before:inset-y-0 before:-left-0.5 before:w-1.5 before:rounded-r-md before:bg-sky-300"
                      : "text-white/70 hover:bg-white/5 hover:text-white border-l-2 border-transparent"
                  }`}
                >
                  <Icon size={21} className="shrink-0" />
                  {!isCollapsed && <span className="truncate">{label}</span>}
                </button>
              );
            }

            const GroupIcon = entry.icon;
            const isOpen = openGroup === entry.label;
            const hasActiveChild = entry.children.some((c) => contem(c, section));

            if (isCollapsed) {
              return (
                <button
                  key={entry.label}
                  type="button"
                  onClick={() => goToGroup(entry.label, entry.children[0].id)}
                  title={entry.label}
                  className={`w-full flex items-center justify-center px-0 py-2.5 transition-colors ${
                    hasActiveChild ? "relative text-sky-300 before:absolute before:inset-y-0 before:left-0 before:w-1.5 before:rounded-r-md before:bg-sky-300" : "text-white/70 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <GroupIcon size={21} className="shrink-0" />
                </button>
              );
            }

            return (
              <div key={entry.label}>
                <div
                  className={`flex items-center transition-colors ${
                    hasActiveChild ? "relative text-sky-300 before:absolute before:inset-y-0 before:left-0 before:w-1.5 before:rounded-r-md before:bg-sky-300" : "text-white/70"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      isOpen || hasActiveChild ? toggleGroupOnly(entry.label) : goToGroup(entry.label, entry.children[0].id)
                    }
                    aria-expanded={isOpen}
                    className="flex-1 min-w-0 flex items-center gap-3 px-5 py-2.5 text-sm leading-snug font-bold text-left hover:text-white transition-colors"
                  >
                    <GroupIcon size={21} className="shrink-0" />
                    <span className="truncate">{entry.label}</span>
                  </button>
                </div>
                {isOpen && (
                  <div className={`relative ${SIDEBAR_MUTED} py-0.5`}>
                    <div className="absolute left-[26px] top-1 bottom-1 w-px bg-white/10" />
                    {entry.children.map((child) => {
                      const ChildIcon = child.icon;
                      const active = contem(child, section);
                      return (
                        <button
                          key={child.id}
                          type="button"
                          onClick={() => goToLeaf(child.id)}
                          title={child.label}
                          className={`relative w-full flex items-center gap-3 pl-11 pr-5 py-2 text-xs text-left transition-colors ${
                            active
                              ? "text-sky-300 font-bold"
                              : "text-white/60 hover:bg-white/5 hover:text-white"
                          }`}
                        >
                          {active && (
                            <div className="absolute left-[26px] top-1/2 -translate-y-1/2 h-4 w-[2px] bg-sky-300" />
                          )}
                          <ChildIcon size={13} className="shrink-0" />
                          <span className={child.id.startsWith("bib-") ? undefined : "truncate"}>{child.label}{child.id === "propinas-confirmar" && porConfirmar ? ` (${porConfirmar})` : ""}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div
          className={`border-t border-white/10 ${SIDEBAR_MUTED} flex items-center gap-2 ${
            isCollapsed ? "flex-col justify-center !gap-3 px-0 py-4" : "px-5 py-4"
          }`}
        >
          <div className="h-9 w-9 shrink-0 rounded-full bg-sky flex items-center justify-center text-sm font-bold text-navy-900">
            {userEmail ? userEmail[0].toUpperCase() : "?"}
          </div>
          {!isCollapsed && (
            <p className="flex-1 min-w-0 text-xs text-white/70 truncate">{userEmail || "Utilizador"}</p>
          )}
          <button
            type="button"
            onClick={() => setIsCollapsed((v) => !v)}
            className="hidden lg:block shrink-0 text-white/50 hover:text-white transition-colors p-1.5"
            title={isCollapsed ? "Expandir" : "Colapsar"}
          >
            {isCollapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={18} />}
          </button>
        </div>

        {alca}
      </aside>

      <div
        style={{ "--lateral": `${largura}px` } as CSSProperties}
        className={`painel flex flex-col min-h-screen transition-all duration-300 mt-16 lg:mt-0 ${aArrastar ? "!transition-none" : ""} ${
          isCollapsed ? "lg:ml-20" : "lg:ml-[var(--lateral)]"
        }`}
      >
        <header className="sticky top-0 z-30 min-h-[64px] lg:h-16 bg-navy-900 text-white border-b border-white/10 px-4 sm:px-5 py-2 flex items-center justify-between gap-4 shadow-sm">
          <div>
            <h1 className="titulo-painel font-serif font-bold text-white">
              {ficha ? "Ficha do estudante" : sectionLabel(section, menu)}
            </h1>
            {!ficha && section === "estudantes" ? (
              <p className="descricao-painel hidden lg:block mt-0.5 text-white/60 font-medium">
                Gestão de Contas de Estudantes
              </p>
            ) : section === "situacao" && estudantesTab === "situacao" ? (
              <p className="descricao-painel hidden lg:block mt-0.5 text-white/60 font-medium">
                Regularização e matrícula (Activo/Trancado/Desistiu) · o n.º nunca é reatribuído
              </p>
            ) : section === "calendario-datas" ? (
              <p className="descricao-painel hidden lg:block mt-0.5 text-white/60 font-medium">
                Feriados, exames, férias e outros eventos do calendário público em /calendario · clique num dia
                para adicionar ou editar
              </p>
            ) : (
              <p className="sub-painel mt-0.5 font-bold tracking-widest text-sky uppercase">{nomePainel}</p>
            )}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {section === "situacao" && estudantesTab === "minutas" && !soDireccao && !ficha && (
              <button
                type="button"
                onClick={() => document.getElementById("btn-adicionar-minuta")?.click()}
                className="lg:hidden inline-flex items-center bg-sky hover:bg-sky/90 text-white font-bold text-xs px-3.5 !h-[34px] !min-h-0 shadow-sm transition-colors whitespace-nowrap"
              >
                + Adicionar minuta
              </button>
            )}
            {section === "edital" && (
              <button
                type="button"
                onClick={() => document.getElementById("edital-adicionar")?.click()}
                className="flex items-center px-3 py-2 bg-white border border-[#2271b1] text-[#2271b1] text-sm font-semibold hover:bg-[#f6f7f7] whitespace-nowrap"
              >
                Adicionar edital
              </button>
            )}
            {section === "galeria" && (
              <>
                <button
                  type="button"
                  id="galeria-importar-site"
                  onClick={() => document.getElementById("galeria-importar-site-btn")?.click()}
                  className="flex items-center px-3 py-2 bg-white border border-[#2271b1] text-[#2271b1] text-sm font-semibold hover:bg-[#f6f7f7] whitespace-nowrap"
                >
                  Importar fotos do site
                </button>
              </>
            )}
            {section === "albuns" && (
              <button
                type="button"
                id="albuns-adicionar"
                onClick={() => document.getElementById("albuns-novo")?.click()}
                className="flex items-center px-3 py-2 bg-white border border-[#2271b1] text-[#2271b1] text-sm font-semibold hover:bg-[#f6f7f7] whitespace-nowrap"
              >
                Adicionar álbum
              </button>
            )}
            {section === "eventos" && eventosTab === "livro" && (
              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById(
                      eventosTab === "livro" ? "livros-adicionar" : "eventos-esj-adicionar"
                    )
                    ?.click()
                }
                className="flex items-center px-3 py-2 bg-white border border-[#2271b1] text-[#2271b1] text-sm font-semibold hover:bg-[#f6f7f7] whitespace-nowrap"
              >
                {eventosTab === "livro" ? "Adicionar livro" : "Adicionar evento"}
              </button>
            )}
            {isBibSection(section) && (
              <button
                type="button"
                onClick={() =>
                  document.getElementById(`biblioteca-adicionar-${BIB_SECTION[section]}`)?.click()
                }
                className="flex items-center px-3 py-2 bg-white border border-[#2271b1] text-[#2271b1] text-sm font-semibold hover:bg-[#f6f7f7] whitespace-nowrap"
              >
                Adicionar projecto
              </button>
            )}
            {section === "videos" && (
              <button
                type="button"
                onClick={() => document.getElementById("videos-adicionar")?.click()}
                className="flex items-center px-3 py-2 bg-white border border-[#2271b1] text-[#2271b1] text-sm font-semibold hover:bg-[#f6f7f7] whitespace-nowrap"
              >
                Adicionar vídeos
              </button>
            )}
            {section === "docentes" && (
              <button
                type="button"
                onClick={() => document.getElementById("btn-criar-docente-modal")?.click()}
                className="inline-flex items-center gap-1.5 bg-sky hover:bg-sky/90 text-white font-bold text-xs px-3.5 py-2 rounded shadow-sm transition-colors whitespace-nowrap"
              >
                <UserPlus size={14} />
                Adicionar Docente
              </button>
            )}
            {section === "cadeiras" && (
              <button
                type="button"
                onClick={() => document.getElementById("btn-criar-cadeira-modal")?.click()}
                className="inline-flex items-center gap-1.5 bg-sky hover:bg-sky/90 text-white font-bold text-xs px-3.5 py-2 rounded shadow-sm transition-colors whitespace-nowrap"
              >
                <BookPlus size={14} />
                Adicionar Cadeira
              </button>
            )}
            {!ficha && section === "estudantes" && (
              <button
                type="button"
                onClick={() => document.getElementById("btn-criar-estudante-modal")?.click()}
                className="lg:hidden inline-flex items-center gap-1.5 bg-sky hover:bg-sky/90 text-white font-bold text-xs px-3.5 !h-[34px] !min-h-0 shadow-sm transition-colors whitespace-nowrap"
              >
                <UserPlus size={14} />
                Criar Conta
              </button>
            )}
            {["administradores", "contas-direccao", "contas-secretaria"].includes(section) && (
              <button
                type="button"
                onClick={() => document.getElementById("btn-criar-conta-modal")?.click()}
                className="lg:hidden inline-flex items-center gap-1.5 bg-sky hover:bg-sky/90 text-white font-bold text-xs px-3.5 !h-[34px] !min-h-0 shadow-sm transition-colors whitespace-nowrap"
              >
                <UserPlus size={14} />
                Adicionar conta
              </button>
            )}
            <div className="hidden lg:block">
              <MenuUtilizador email={userEmail} onPainel={() => goToLeaf("painel")} onSair={sair} />
            </div>
          </div>
        </header>

        {section === "eventos" && (
          <div className="bg-white border-b border-navy-100 px-4 sm:px-5">
            {/* No telemóvel os tipos de evento ficam num selector */}
            <div className="sm:hidden py-3">
              <Select aria-label="Tipo de evento" className="esj-field" value={eventosTab} onChange={(e) => setEventosTab(e.target.value as typeof eventosTab)}>
                <option value="conferencia">Conferência</option>
                <option value="semana">Semana da Comunicação</option>
                <option value="coloquio">Colóquios</option>
                <option value="livro">Lançamento de livro</option>
              </Select>
            </div>
            <div className="hidden sm:flex flex-wrap">
              {(
                [
                  { id: "conferencia" as const, label: "Conferência" },
                  { id: "semana" as const, label: "Semana da Comunicação" },
                  { id: "coloquio" as const, label: "Colóquios" },
                  { id: "livro" as const, label: "Lançamento de livro" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setEventosTab(t.id)}
                  className={`relative -mb-px px-4 py-2.5 text-sm font-bold tracking-wide transition-colors ${
                    eventosTab === t.id
                      ? "z-10 text-navy-900 border-b-2 border-sky"
                      : "text-navy-900/55 hover:text-navy-900"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {(() => {
          const tabs = folhas(NAV).find((leaf) => leaf.tabs && contem(leaf, section))?.tabs;
          return tabs ? (
            <div className="bg-white border-b border-navy-100 px-4 sm:px-5 pt-4">
              <div className="flex flex-nowrap sm:gap-2 overflow-x-auto -mb-px">
                {tabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => goToLeaf(t.id)}
                    className={`esj-separador !mb-0 !text-xs ${section === t.id ? "esj-separador-activo" : ""}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null;
        })()}

        {!ficha && !soDireccao && (section === "resultados" || section === "situacao") && (
          <div className={`bg-white border-b border-navy-100 !px-4 sm:!px-5 ${section === "situacao" ? "pt-2" : "pt-4"} flex flex-wrap items-end justify-between gap-x-4`}>
            <div className="flex flex-nowrap sm:gap-2 overflow-x-auto -mb-px">
              {(section === "resultados"
                ? [
                    { id: "pautas", label: "Pautas", activo: pautasTab === "pautas", abrir: () => setPautasTab("pautas") },
                    { id: "frequencia", label: "Pautas de frequência", activo: pautasTab === "frequencia", abrir: () => setPautasTab("frequencia") },
                    { id: "candidatura", label: "Pautas de candidatura", activo: pautasTab === "candidatura", abrir: () => setPautasTab("candidatura") },
                  ]
                : [
                    { id: "pedidos", label: "Pedidos", activo: estudantesTab === "pedidos", abrir: () => { setPesquisaSituacao(""); setEstudantesTab("pedidos"); } },
                    { id: "minutas", label: "Minutas", activo: estudantesTab === "minutas", abrir: () => { setPesquisaSituacao(""); setEstudantesTab("minutas"); } },
                    { id: "situacao", label: "Situação", activo: estudantesTab === "situacao", abrir: () => { setPesquisaSituacao(""); setEstudantesTab("situacao"); } },
                  ]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={t.abrir}
                  className={`esj-separador !mb-0 !text-xs ${t.activo ? "esj-separador-activo" : ""}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {section === "situacao" && (
              <div className="order-first w-full flex justify-end sm:order-none sm:w-auto sm:flex-1">
                <div className="relative w-full sm:max-w-[368px] mb-2">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-900/40" />
                <input
                  type="search"
                  value={pesquisaSituacao}
                  onChange={(e) => setPesquisaSituacao(e.target.value)}
                  placeholder={estudantesTab === "minutas" ? "Pesquisar minutas…" : "Pesquisar por número ou nome…"}
                  aria-label="Pesquisar"
                  className="esj-field !w-full !pl-9"
                />
                </div>
                {estudantesTab === "minutas" && (
                  <button
                    type="button"
                    onClick={() => document.getElementById("btn-adicionar-minuta")?.click()}
                    className="hidden lg:block ml-2 mb-2 h-9 shrink-0 whitespace-nowrap bg-sky px-3 text-xs font-bold text-white hover:bg-sky/90"
                  >
                    + Adicionar minuta
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        <main className="painel-conteudo flex-1 p-4 sm:p-5">
        <AbrirNoPainel />
          {needsSchema && <SchemaInstall />}
          {ficha && <FichaEstudante key={ficha} numero={ficha} onAction={showNote} />}
          {section === "painel" && (
            <Painel
              onGo={(id) => {
                setSmsBloqueado(null);
                setFiltroEstudantesInicial(null);
                if (id === "candidaturas") {
                  setPautasTab("candidatura");
                  setSection("resultados");
                } else setSection(id);
              }}
              userEmail={userEmail}
            />
          )}
          {section === "edital" && <Edital onAction={showNote} />}
          {section === "eventos" && eventosTab === "livro" && (
            <Publicacoes key="livro" onAction={showNote} categoria="livro" />
          )}
          {section === "eventos" && eventosTab !== "livro" && (
            <EventosEsjGestao key={eventosTab} tipo={eventosTab} onAction={showNote} />
          )}
          {isBibSection(section) && (
            <BibliotecaCientificaGestao
              key={section}
              curso={BIB_SECTION[section]}
              onAction={showNote}
            />
          )}
          {section === "galeria" && <Galeria />}
          {section === "albuns" && <AlbunsGaleria />}
          {section === "calendario" && <CalendarioAcademico onAction={showNote} />}
          {section === "calendario-datas" && <CalendarioAcademicoGestao onAction={showNote} />}
          {section === "aprovacoes" && <PautasDirector onAction={showNote} podeAprovar={director} />}
          {!soDireccao && section === "resultados" && pautasTab === "pautas" && <PautasAcademicas onAction={showNote} />}
          {!soDireccao && section === "resultados" && pautasTab === "frequencia" && <PautasFrequencia />}
          {!soDireccao && section === "resultados" && pautasTab === "candidatura" && <Candidaturas />}
          {section === "noticias" && <NoticiasPainel onAction={showNote} onIrNewsletter={() => { setAbaNewsletter("agenda"); setSection("newsletter"); }} />}
          {section === "redes" && <RedesSociais />}
          {section === "newsletter" && <NewsletterEnvio aba={abaNewsletter} />}
          {section === "folha" && <FolhaAcademica onAction={showNote} />}
          {section === "videos" && <Videos onAction={showNote} />}
          {section === "documentos" && <Documentos />}
          {section === "cadeiras" && <Cadeiras />}
          {section === "docentes" && <ContasDocentes onVerEstudantesCadeira={verEstudantesCadeira} />}
          {!ficha && section === "estudantes" && <ContasEstudantes filtroInicial={filtroEstudantesInicial} abrirFicha={abrirFicha} />}
          {section === "administradores" && <ContasAdministradores key="administradores" />}
          {section === "contas-direccao" && <ContasAdministradores key="direccao" area="direccao" />}
          {section === "contas-secretaria" && <ContasAdministradores key="secretaria" area="secretaria" />}
          {section === "dp-anuncios" && <DocumentosDireccao key="anuncio" tipo="anuncio" onAction={showNote} />}
          {section === "dp-comunicados" && <DocumentosDireccao key="comunicado" tipo="comunicado" onAction={showNote} />}
          {section === "est-estatistica" && <EstatisticaEstudantes onGo={setSection} />}
          {section === "est-pautas" && <PautasDirector onAction={showNote} podeAprovar={false} soPublicadas />}
          {(
            [
              ["est-situacao", undefined],
              ["est-desistidos", "desistiu"],
              ["est-trancados", "trancado"],
              ["est-falta", "falta"],
              ["est-defenderam", "defendeu"],
            ] as const
          ).map(([id, estado]) => !ficha && section === id && <SituacaoEstudantes key={id} onAction={showNote} estado={estado} abrirFicha={abrirFicha} comEstado />)}
          {!ficha && ANOS_ANTERIORES.map((a, i) => section === `lista-${i + 1}` && <ListasAnteriores key={a} ano={a} abrirFicha={abrirFicha} />)}
          {!ficha && section === "arquivo-listas" && <ListasAnteriores abrirFicha={abrirFicha} />}
          {(section === "propinas" || section === "propinas-confirmar" || section === "propinas-mpesa") && (
            <PropinasGestao key={section} vista={section === "propinas-confirmar" ? "confirmar" : section === "propinas-mpesa" ? "mpesa" : "pagamentos"} onAction={showNote} onPendentes={setPorConfirmar} />
          )}
          {section === "accoes" && area !== "secretaria" && <Accoes />}
          {section === "situacao" && estudantesTab === "pedidos" && <PedidosEstudantes pesquisa={pesquisaSituacao} />}
          {section === "situacao" && estudantesTab === "minutas" && <MinutasGestao onAction={showNote} pesquisa={pesquisaSituacao} />}
          {!ficha && section === "situacao" && estudantesTab === "situacao" && <SituacaoEstudantes onAction={showNote} pesquisa={pesquisaSituacao} abrirFicha={abrirFicha} />}
          {section === "anuncios" && (
            <Anuncios
              key={smsBloqueado ? "sms-subscritores" : "sms"}
              onAction={showNote}
              bloqueado={smsBloqueado}
            />
          )}
          {section === "subscritores" && (
            <Subscritores
              onAction={showNote}
              onEnviarSms={(telefones) => {
                setSmsBloqueado({ telefones });
                setOpenGroup("Secretaria");
                setSection("anuncios");
                setIsMobileMenuOpen(false);
              }}
            />
          )}
        </main>
      </div>

      {note && (
        <div
          className="fixed bottom-6 right-6 z-[200] max-w-sm bg-navy-800 text-white text-sm font-semibold px-5 py-4 shadow-lg"
          role="status"
        >
          {note}
        </div>
      )}
    </div>
  );
}

const CARD_COLORS = [
  { bg: "bg-sky/10", text: "text-sky" },
  { bg: "bg-leaf/10", text: "text-leaf" },
  { bg: "bg-crimson/10", text: "text-crimson" },
  { bg: "bg-navy-100", text: "text-navy-800" },
];

/** Ícone de quem tem a sessão iniciada, com as opções do painel. */
function Painel({ onGo, userEmail }: { onGo: (s: Section) => void; userEmail: string }) {
  const [stats, setStats] = useState<{ total: number; porCurso: { curso: string; total: number }[] }>({
    total: 0,
    porCurso: [],
  });
  useEffect(() => {
    statsAnoLectivo()
      .then(setStats)
      .catch(() => setStats({ total: 0, porCurso: [] }));
  }, []);

  const cursosComTotais = COURSES.map((curso) => ({
    curso,
    nome: curso.replace(/^Licenciatura em\s+/i, ""),
    total: stats.porCurso.find((c) => c.curso === curso)?.total ?? 0,
  }));

  return (
    <div className="space-y-4">
      <div className="bg-white border border-navy-100 p-8">
        <h2 className="font-serif text-base font-bold text-navy-900">Bem-vindo ao painel de administração</h2>
        <p className="mt-1 text-xs text-navy-900/65">
          Olá, {userEmail || "utilizador"}. Este é o seu painel de gestão
        </p>

        <div className="mt-6 pt-6 border-t border-navy-100 grid md:grid-cols-2 xl:grid-cols-4 gap-4">
          <div>
            <p className="text-[10px] font-bold tracking-widest text-sky">INTRODUÇÃO</p>
            <p className="mt-2 text-xs text-navy-900/65">Veja todas as notícias ou</p>
            <button
              type="button"
              onClick={() => {
                onGo("noticias");
                // Abre já uma notícia nova, depois de o painel das notícias montar
                setTimeout(() => document.getElementById("btn-criar-noticia")?.click(), 0);
              }}
              className="mt-3 inline-flex h-9 items-center whitespace-nowrap bg-leaf hover:bg-crimson px-4 text-[10px] font-semibold tracking-wide text-white transition-colors"
            >
              ADICIONAR NOVA NOTÍCIA
            </button>
          </div>
          <div>
            <p className="text-[10px] font-bold tracking-widest text-sky">PRÓXIMOS PASSOS</p>
            <ul className="mt-2 space-y-2 text-xs">
              <li>
                <a
                  href="/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-navy-900 hover:text-crimson"
                >
                  <ExternalLink size={12} /> Ver o seu sítio
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onGo("candidaturas")}
                  className="inline-flex items-center gap-1.5 text-navy-900 hover:text-crimson"
                >
                  <Users size={12} /> Gerir candidaturas
                </button>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-[10px] font-bold tracking-widest text-sky">MAIS ACÇÕES</p>
            <ul className="mt-2 space-y-2 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => onGo("galeria")}
                  className="inline-flex items-center gap-1.5 text-navy-900 hover:text-crimson"
                >
                  <Images size={12} /> Adicionar multimédia
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onGo("videos")}
                  className="inline-flex items-center gap-1.5 text-navy-900 hover:text-crimson"
                >
                  <Video size={12} /> Gerir vídeos
                </button>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-[10px] font-bold tracking-widest text-sky flex items-center gap-1.5">
              <GraduationCap size={12} /> RESUMO DO ANO LECTIVO
            </p>
            <ul className="mt-2 space-y-1.5 text-xs">
              <li className="flex items-center justify-between gap-4">
                <span className="text-navy-900/70">Inscritos</span>
                <strong className="text-navy-900">{stats.total}</strong>
              </li>
              <li className="flex items-center justify-between gap-4">
                <span className="text-navy-900/70">Cursos</span>
                <strong className="text-navy-900">{stats.porCurso.length}</strong>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          {cursosComTotais.map((c, i) => {
            const color = CARD_COLORS[i % CARD_COLORS.length];
            return (
              <button
                key={c.curso}
                type="button"
                onClick={() => onGo("candidaturas")}
                className="bg-white border border-navy-100 p-6 flex flex-col items-center text-center hover:border-sky transition-colors"
              >
                <span className={`h-11 w-11 rounded-full ${color.bg} ${color.text} flex items-center justify-center mb-3`}>
                  <GraduationCap size={18} />
                </span>
                <span className="text-2xl font-bold text-navy-900">{c.total}</span>
                <span className="mt-1 text-[11px] font-semibold tracking-wide text-navy-900/55">
                  {c.nome.toUpperCase()}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Edital({ onAction }: { onAction: (m: string) => void }) {
  const [items, setItems] = useState<
    { id: string; title: string; file_url: string; vigente?: boolean }[]
  >([]);
  const [busy, setBusy] = useState(false);
  const [abrir, setAbrir] = useState(false);
  const [editar, setEditar] = useState<{ id: string; title: string; file_url: string } | null>(null);
  const [titulo, setTitulo] = useState("");
  const [ficheiroUrl, setFicheiroUrl] = useState("");
  const [selectorAberto, setSelectorAberto] = useState(false);
  const [selectorTab, setSelectorTab] = useState<"upload" | "galeria">("upload");
  const [espera, setEspera] = useState("");

  const refresh = () => {
    listEditaisGestao()
      .then((rows) => { setItems(rows); setEspera(""); })
      .catch(() => setEspera("Não foi possível carregar"));
  };

  useEffect(() => {
    refresh();
  }, []);

  const abrirNovo = () => {
    setEditar(null);
    setTitulo("");
    setFicheiroUrl("");
    setAbrir(true);
  };

  const abrirEditar = (item: { id: string; title: string; file_url: string }) => {
    setEditar(item);
    setTitulo(item.title);
    setFicheiroUrl(item.file_url);
    setAbrir(true);
  };

  const fechar = () => {
    setAbrir(false);
    setEditar(null);
    setFicheiroUrl("");
    setSelectorAberto(false);
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const title = titulo.trim();
    if (!title) {
      onAction("Indique o título do edital.");
      return;
    }
    if (!editar && !ficheiroUrl) {
      onAction("Escolha o ficheiro do edital.");
      return;
    }
    setBusy(true);
    try {
      if (editar) {
        const novo = ficheiroUrl && ficheiroUrl !== editar.file_url ? ficheiroUrl : undefined;
        await updateEdital(editar.id, title, novo);
        onAction("O edital foi actualizado.");
      } else {
        await addEdital(title, ficheiroUrl);
        onAction("O edital foi gravado.");
      }
      fechar();
      refresh();
    } catch (error) {
      onAction(cmsError(error));
    } finally {
      setBusy(false);
    }
  };

  const tornarVigente = async (item: { id: string; title: string }) => {
    setBusy(true);
    try {
      await setEditalVigente(item.id);
      refresh();
      onAction("Este edital é o visível no sítio.");
    } catch (error) {
      onAction(cmsError(error));
    } finally {
      setBusy(false);
    }
  };

  const eliminar = async (item: { id: string; title: string }) => {
    if (!window.confirm(`Eliminar «${item.title}»?`)) return;
    setBusy(true);
    try {
      await deleteEdital(item.id);
      refresh();
      onAction("O edital foi eliminado.");
    } catch (error) {
      onAction(cmsError(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <button id="edital-adicionar" type="button" hidden onClick={abrirNovo} />

      {items.length === 0 ? (
        <p className="text-sm text-navy-900/50">{espera || "Ainda sem editais na base"}</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {items.map((item) => {
            const tipo = tipoFicheiroEdital(item.file_url);
            return (
            <div key={item.id} className="bg-white border border-navy-100">
              <div className="relative aspect-[210/297] bg-cream overflow-hidden">
                {tipo === "imagem" ? (
                  <img
                    src={item.file_url}
                    alt=""
                    className="absolute inset-0 w-full h-full object-contain p-2"
                  />
                ) : tipo === "pdf" ? (
                  <iframe
                    src={item.file_url}
                    title={item.title}
                    className="absolute inset-0 w-full h-full"
                  />
                ) : (
                  <a
                    href={item.file_url}
                    download
                    className="absolute inset-0 flex items-center justify-center text-navy-900/70 text-sm p-4 text-center underline"
                  >
                    Descarregar
                  </a>
                )}
              </div>
              <div className="p-2.5">
                <p className="text-[13px] font-semibold text-navy-900 leading-snug line-clamp-2">
                  {item.title}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => abrirEditar(item)}
                    className="text-[12px] text-sky hover:underline"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void eliminar(item)}
                    className="text-[12px] text-crimson hover:underline disabled:opacity-50"
                  >
                    Eliminar
                  </button>
                  <button
                    type="button"
                    disabled={busy || item.vigente}
                    onClick={() => void tornarVigente(item)}
                    className="text-[12px] text-sky hover:underline disabled:opacity-50"
                  >
                    {item.vigente ? "Fixado" : "Fixar"}
                  </button>
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {abrir && (
        <div className="fixed inset-0 bg-navy-900/50 z-[180] flex items-center justify-center p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white border border-navy-100 p-[15px]">
            <div className="flex items-center justify-between gap-4 mb-6">
              <h2 className="font-serif text-lg lg:text-xl font-bold text-navy-900">
                {editar ? "Editar edital" : "Adicionar edital"}
              </h2>
              <button type="button" onClick={fechar} className="text-navy-900/50 hover:text-navy-900">
                <X size={18} />
              </button>
            </div>
            <form className="space-y-5" onSubmit={onSubmit}>
              <label className="block">
                <span className="block text-sm font-bold text-navy-900 mb-1.5">Título</span>
                <input
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  required
                  className="esj-field"
                />
              </label>
              <div className="block">
                <span className="block text-sm font-bold text-navy-900 mb-1.5">
                  {editar ? "Ficheiro" : "Ficheiro (PDF, imagem ou documento)"}
                </span>
                {ficheiroUrl ? (
                  <div className="space-y-2">
                    {tipoFicheiroEdital(ficheiroUrl) === "imagem" ? (
                      <img src={ficheiroUrl} alt="" className="max-h-40 w-auto border border-navy-100" />
                    ) : (
                      <p className="text-sm text-navy-900/70 break-all">
                        {decodeURIComponent(ficheiroUrl.split("/").pop()?.split("?")[0] || "Ficheiro escolhido")}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectorTab("upload");
                        setSelectorAberto(true);
                      }}
                      className="text-[#2271b1] text-[13px] hover:underline underline-offset-2"
                    >
                      {editar ? "Substituir ficheiro" : "Trocar ficheiro"}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectorTab("upload");
                      setSelectorAberto(true);
                    }}
                    className="w-full min-h-[120px] p-6 border-2 border-dashed border-[#ccd0d4] bg-white/50 flex flex-col items-center justify-center gap-2"
                  >
                    <Upload className="w-10 h-10 text-[#ccd0d4]" />
                    <span className="text-[14px] text-[#3c434a]">Escolher ficheiro</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectorTab("galeria");
                  setSelectorAberto(true);
                }}
                className="bg-sky hover:bg-crimson inline-flex h-9 items-center whitespace-nowrap text-white font-semibold text-xs tracking-wide px-4 transition-colors"
              >
                BUSCAR DA GALERIA
              </button>
              <button
                type="submit"
                disabled={busy}
                className="bg-navy-900 hover:bg-crimson disabled:opacity-60 inline-flex h-9 items-center whitespace-nowrap text-white font-semibold text-xs tracking-wide px-4 transition-colors"
              >
                {busy ? "A GRAVAR…" : editar ? "GUARDAR" : "ADICIONAR"}
              </button>
            </form>
          </div>
        </div>
      )}
      {selectorAberto && (
        <ImageSelector
          key={selectorTab}
          initialTab={selectorTab}
          titulo="Ficheiro do edital"
          accept=".pdf,image/*,.doc,.docx,.odt,.zip"
          pasta="editais"
          onClose={() => setSelectorAberto(false)}
          onSelect={setFicheiroUrl}
        />
      )}
    </div>
  );
}

function Publicacoes({
  onAction,
  categoria,
}: {
  onAction: (m: string) => void;
  categoria: Categoria;
}) {
  const [items, setItems] = useState<{ id: string; title: string; image: string; destaque?: boolean }[]>([]);
  const [selectorAberto, setSelectorAberto] = useState(false);
  const [editarId, setEditarId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);
  const livro = categoria === "livro";
  const [espera, setEspera] = useState("");
  const botaoId = livro ? "livros-adicionar" : "eventos-adicionar";

  const refresh = () => {
    listPublicacoesGestao(categoria)
      .then((rows) => { setItems(rows); setEspera(""); })
      .catch((error) => {
        if (isMissingTable(error)) setMissing(true);
        setEspera(isMissingTable(error) ? "" : "Não foi possível carregar");
        setItems([]);
      });
  };

  useEffect(() => {
    refresh();
  }, [categoria]);

  const abrirNovo = () => {
    setEditarId(null);
    setSelectorAberto(true);
  };

  const aplicarFoto = async (image: string) => {
    setSelectorAberto(false);
    setBusy(true);
    try {
      if (editarId) {
        await updatePublicacaoImagem(editarId, image);
        onAction(livro ? "A imagem do livro foi actualizada." : "A imagem do cartaz foi actualizada.");
      } else {
        await addPublicacaoImagem(image, categoria);
        onAction(livro ? "O livro foi publicado." : "O cartaz foi publicado.");
      }
      setMissing(false);
      refresh();
    } catch (error) {
      if (isMissingTable(error)) setMissing(true);
      onAction(cmsError(error));
    } finally {
      setEditarId(null);
      setBusy(false);
    }
  };

  const tornarFixado = async (item: { id: string; title: string }) => {
    setBusy(true);
    try {
      await setPublicacaoDestaque(item.id, categoria);
      refresh();
      onAction(livro ? "Este livro está fixado na página inicial." : "Este cartaz está fixado na página inicial.");
    } catch (error) {
      onAction(cmsError(error));
    } finally {
      setBusy(false);
    }
  };

  const eliminar = async (item: { id: string; title: string }) => {
    if (!window.confirm(`Eliminar «${item.title}»?`)) return;
    setBusy(true);
    try {
      await deletePublicacao(item.id);
      refresh();
      onAction(livro ? "O livro foi eliminado." : "O cartaz foi eliminado.");
    } catch (error) {
      onAction(cmsError(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button id={botaoId} type="button" hidden onClick={abrirNovo} />
      {missing && <SchemaInstall />}
      {items.length === 0 ? (
        <p className="text-sm text-navy-900/50">
          {espera || (livro ? "Ainda sem livros na base" : "Ainda sem cartazes na base")}
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {items.map((item) => (
            <div key={item.id} className="bg-white border border-navy-100">
              <div
                className={`relative overflow-hidden bg-cream ${
                  livro ? "aspect-square" : "aspect-[210/297]"
                }`}
              >
                <img
                  src={item.image}
                  alt=""
                  className={
                    livro
                      ? "absolute inset-0 w-full h-full object-contain p-2"
                      : "absolute inset-0 w-full h-full object-cover"
                  }
                />
              </div>
              <div className="p-2.5">
                <p className="text-[13px] font-semibold text-navy-900 leading-snug line-clamp-2">
                  {item.title}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEditarId(item.id);
                      setSelectorAberto(true);
                    }}
                    className="text-[12px] text-sky hover:underline"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void eliminar(item)}
                    className="text-[12px] text-crimson hover:underline disabled:opacity-50"
                  >
                    Eliminar
                  </button>
                  <button
                    type="button"
                    disabled={busy || item.destaque}
                    onClick={() => void tornarFixado(item)}
                    className="text-[12px] text-sky hover:underline disabled:opacity-50"
                  >
                    {item.destaque ? "Fixado" : "Fixar"}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {selectorAberto && (
        <ImageSelector
          initialTab="upload"
          onClose={() => {
            setSelectorAberto(false);
            setEditarId(null);
          }}
          onSelect={(url) => void aplicarFoto(url)}
        />
      )}
    </>
  );
}

function CalendarioAcademico({ onAction }: { onAction: (m: string) => void }) {
  const [data, setData] = useState<Calendario>(DEFAULT_CALENDARIO);
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    loadCalendario().then(setData);
  }, []);

  const actualizarCampo = (key: keyof Calendario, valor: string) => {
    if (contarPalavras(valor) > 30) return;
    setData({ ...data, [key]: valor });
  };

  const publish = async () => {
    setBusy(true);
    try {
      await publishCalendario(data);
      setMissing(false);
      onAction("O calendário académico foi actualizado em /#ensino.");
    } catch (error) {
      if (isMissingTable(error)) setMissing(true);
      onAction(cmsError(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full bg-white border border-navy-100 p-2 sm:p-8 space-y-4">
      {missing && <SchemaInstall />}
      <CalendarioPublico cal={data} editar={actualizarCampo} />
      <button
        type="button"
        disabled={busy}
        onClick={publish}
        className="bg-leaf hover:bg-crimson disabled:opacity-60 mx-auto flex h-9 w-fit items-center whitespace-nowrap text-white font-semibold text-xs tracking-wide px-4 transition-colors"
      >
        {busy ? "A GRAVAR…" : "GUARDAR CALENDÁRIO"}
      </button>
    </div>
  );
}

function Videos({ onAction }: { onAction: (m: string) => void }) {
  const [items, setItems] = useState<{ id: string; title: string; url: string; principal?: boolean }[]>([]);
  const [aTocar, setATocar] = useState("");
  const [busy, setBusy] = useState(false);
  const [abrir, setAbrir] = useState(false);
  const [editar, setEditar] = useState<{ id: string; title: string; url: string } | null>(null);
  const [titulo, setTitulo] = useState("");
  const [ligacao, setLigacao] = useState("");
  const [espera, setEspera] = useState("");

  const refresh = () => {
    listVideosGestao()
      .then((rows) => { setItems(rows); setEspera(""); })
      .catch(() => setEspera("Não foi possível carregar"));
  };

  useEffect(() => {
    refresh();
  }, []);

  const abrirNovo = () => {
    setEditar(null);
    setTitulo("");
    setLigacao("");
    setAbrir(true);
  };

  const abrirEditar = (v: { id: string; title: string; url: string }) => {
    setEditar(v);
    setTitulo(v.title);
    setLigacao(v.url);
    setAbrir(true);
  };

  const fechar = () => {
    setAbrir(false);
    setEditar(null);
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const title = titulo.trim();
    const url = ligacao.trim();
    if (!title || !url) {
      onAction("Indique o título e a ligação do vídeo.");
      return;
    }
    setBusy(true);
    try {
      if (editar) {
        await updateVideo(editar.id, title, url);
        onAction("O vídeo foi actualizado.");
      } else {
        await publishVideo(title, url);
        onAction("O vídeo foi gravado.");
      }
      fechar();
      refresh();
    } catch (error) {
      onAction(cmsError(error));
    } finally {
      setBusy(false);
    }
  };

  const tornarPrincipal = async (v: { id: string; title: string }) => {
    setBusy(true);
    try {
      await setVideoPrincipal(v.id);
      refresh();
      onAction("Este vídeo é o principal da playlist.");
    } catch (error) {
      onAction(cmsError(error));
    } finally {
      setBusy(false);
    }
  };

  const eliminar = async (v: { id: string; title: string }) => {
    if (!window.confirm(`Eliminar «${v.title}»?`)) return;
    setBusy(true);
    try {
      await deleteVideo(v.id);
      refresh();
      onAction("O vídeo foi eliminado.");
    } catch (error) {
      onAction(cmsError(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <button id="videos-adicionar" type="button" hidden onClick={abrirNovo} />

      {items.length === 0 ? (
        <p className="text-sm text-navy-900/50">{espera || "Ainda sem vídeos na base"}</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((v) => {
            const src = videoEmbedSrc(v.url);
            const capa = videoThumb(v.url);
            return (
              <div key={v.id} className="relative aspect-video overflow-hidden bg-navy-900">
                {aTocar === v.id ? (
                  <iframe
                    src={`${src}${src.includes("?") ? "&" : "?"}autoplay=1`}
                    title={v.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="absolute inset-0 w-full h-full"
                  />
                ) : (
                  <>
                    {capa && <img src={capa} alt="" className="absolute inset-0 w-full h-full object-cover" />}
                    <button
                      type="button"
                      aria-label={`Ver ${v.title}`}
                      onClick={() => (src ? setATocar(v.id) : window.open(v.url, "_blank", "noopener"))}
                      className="absolute inset-0 flex items-center justify-center"
                    >
                      <span className="mb-10 flex h-12 w-12 items-center justify-center rounded-full bg-black/60 text-white">
                        <Play size={20} fill="currentColor" />
                      </span>
                    </button>
                    <div className="absolute inset-x-0 bottom-0 bg-black/65 p-2.5">
                      <p className="text-[13px] font-semibold text-white leading-snug line-clamp-2">{v.title}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => abrirEditar(v)}
                      className="text-[12px] text-sky-300 hover:underline"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void eliminar(v)}
                      className="text-[12px] text-red-300 hover:underline disabled:opacity-50"
                    >
                      Eliminar
                    </button>
                    <button
                      type="button"
                      disabled={busy || v.principal}
                      onClick={() => void tornarPrincipal(v)}
                      className="text-[12px] text-sky-300 hover:underline disabled:opacity-50"
                    >
                      {v.principal ? "Fixado" : "Fixar"}
                    </button>
                  </div>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {abrir && (
        <div className="fixed inset-0 bg-navy-900/50 z-[180] flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-white border border-navy-100 p-[15px]">
            <div className="flex items-center justify-between gap-4 mb-6">
              <h2 className="font-serif text-lg lg:text-xl font-bold text-navy-900">
                {editar ? "Editar vídeo" : "Adicionar vídeos"}
              </h2>
              <button type="button" onClick={fechar} className="text-navy-900/50 hover:text-navy-900">
                <X size={18} />
              </button>
            </div>
            <form className="space-y-5" onSubmit={onSubmit}>
              <label className="block">
                <span className="block text-sm font-bold text-navy-900 mb-1.5">Título</span>
                <div className="bg-white border border-[#ccd0d4]">
                  <textarea
                    value={titulo}
                    onChange={(e) => setTitulo(e.target.value)}
                    required
                    rows={4}
                    placeholder="Escreva o título…"
                    className="w-full min-h-[6rem] px-4 py-3 text-[16px] text-[#2c3338] leading-relaxed border-0 outline-none resize-y bg-transparent"
                  />
                </div>
              </label>
              <label className="block">
                <span className="block text-sm font-bold text-navy-900 mb-1.5">Ligação YouTube ou Vimeo</span>
                <input
                  value={ligacao}
                  onChange={(e) => setLigacao(e.target.value)}
                  type="url"
                  required
                  className="esj-field"
                  placeholder="https://"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="bg-leaf hover:bg-crimson disabled:opacity-60 inline-flex h-9 items-center whitespace-nowrap text-white font-semibold text-xs tracking-wide px-4 transition-colors"
              >
                {busy ? "A GRAVAR…" : editar ? "GUARDAR" : "PUBLICAR VÍDEO"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

type CandidaturaItem = {
  protocolo: string;
  nome: string;
  email: string | null;
  curso: string;
  turno: string | null;
  nivel: string | null;
  delegacao: string | null;
  ano_lectivo?: string | null;
  created_at: string;
};

type PautaLigada = { id: string; nota_portugues: number; nota_historia: number; publicado: boolean };
type TurmaLigada = { numero_estudante: string };

/**
 * Coluna "Resultados" de uma candidatura — os dois campos ficam sempre
 * visíveis e editáveis (nunca é preciso clicar em "Lançar resultado" nem
 * num lápis para corrigir depois, ex.: numa reclamação). Estado local
 * porque cada linha edita só as suas próprias notas, sem mexer nas
 * restantes; sincroniza sozinha se a pauta mudar por fora (ex.: depois de
 * gravar e a lista recarregar).
 */
function LinhaNotas({
  c,
  pauta,
  guardando,
  onGuardar,
}: {
  c: CandidaturaItem;
  pauta: PautaLigada | undefined;
  guardando: boolean;
  onGuardar: (c: CandidaturaItem, notaPortugues: string, notaHistoria: string) => void;
}) {
  const [notaPortugues, setNotaPortugues] = useState(pauta ? String(pauta.nota_portugues) : "");
  const [notaHistoria, setNotaHistoria] = useState(pauta ? String(pauta.nota_historia) : "");

  useEffect(() => {
    setNotaPortugues(pauta ? String(pauta.nota_portugues) : "");
    setNotaHistoria(pauta ? String(pauta.nota_historia) : "");
  }, [pauta?.nota_portugues, pauta?.nota_historia]);

  // Enter só tira o foco: a gravação é sempre a de «sair dos campos»
  const onEnter = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    e.currentTarget.blur();
  };

  const gravar = () => {
    if (guardando || notaPortugues === "" || notaHistoria === "") return;
    // Sem mudanças nunca grava: clicar e sair não pode criar contas
    if (pauta && Number(notaPortugues) === Number(pauta.nota_portugues) && Number(notaHistoria) === Number(pauta.nota_historia)) return;
    onGuardar(c, notaPortugues, notaHistoria);
  };

  return (
    <div
      className="flex items-center gap-1.5"
      onClick={(e) => e.stopPropagation()}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) gravar();
      }}
    >
      <input
        type="number"
        min={0}
        max={20}
        step={0.1}
        value={notaPortugues}
        onChange={(e) => setNotaPortugues(e.target.value)}
        onKeyDown={onEnter}
        placeholder="Port."
        title="Nota de Português"
        className={`w-14 border border-navy-100 px-1 py-1 text-xs text-center outline-none focus:border-sky ${notaPortugues !== "" && Number(notaPortugues) < 10 ? "text-red-600" : ""}`}
      />
      <input
        type="number"
        min={0}
        max={20}
        step={0.1}
        value={notaHistoria}
        onChange={(e) => setNotaHistoria(e.target.value)}
        onKeyDown={onEnter}
        placeholder="Hist."
        title="Nota de História"
        className={`w-14 border border-navy-100 px-1 py-1 text-xs text-center outline-none focus:border-sky ${notaHistoria !== "" && Number(notaHistoria) < 10 ? "text-red-600" : ""}`}
      />
    </div>
  );
}

let copiaCandidaturas: { items: CandidaturaItem[]; pauta: Record<string, PautaLigada>; turma: Record<string, TurmaLigada> } | null = null;

function Candidaturas() {
  const [items, setItems] = useState<CandidaturaItem[]>(copiaCandidaturas?.items ?? []);
  // Só depois de a lista chegar é que se pode dizer que não há candidaturas
  const [carregado, setCarregado] = useState(copiaCandidaturas !== null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState("");
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [eliminando, setEliminando] = useState(false);
  const [lugar, setLugar] = useState<{ escola: string; juri: string; sala: string } | null>(null);

  // Ciclo de admissão em vista — "Candidatura {ano}". Cada candidatura fica
  // marcada com o ano em que entrou (candidaturas-ano-lectivo.sql); os anos
  // transactos ficam disponíveis no selector junto ao título, sem se
  // misturarem com o ciclo actual nem se perderem.
  const [anoSelecionado, setAnoSelecionado] = useState(ANO_INSCRICOES);
  // Enquanto não houver candidaturas do ano de inscrições, abre no ano que já tem lista
  const temCandidaturas = items.length > 0;
  useEffect(() => {
    if (temCandidaturas && !items.some((c) => (c.ano_lectivo || ANO_LECTIVO) === ANO_INSCRICOES)) {
      setAnoSelecionado(ANO_LECTIVO);
    }
    // Só na primeira carga: depois manda a escolha de quem está a ver
  }, [temCandidaturas]);
  const anosDisponiveis = Array.from(
    new Set([ANO_INSCRICOES, ANO_LECTIVO, ...items.map((c) => c.ano_lectivo || ANO_LECTIVO)])
  ).sort((a, b) => b.localeCompare(a));

  // Filtro por curso — a mesma lista serve os 4 cursos, sem ter de os
  // procurar a olho no meio de todos. O valor guardado é o título completo
  // (o que vem na candidatura), mas o selector mostra o nome por extenso
  // ("Publicidade e Marketing"), sem o prefixo "Licenciatura em".
  const [cursoSelecionado, setCursoSelecionado] = useState("todos");
  const cursosDisponiveis = Array.from(
    new Set([...CURSOS_POR_NIVEL.Licenciatura.map((c) => c.titulo), ...items.map((c) => c.curso).filter(Boolean)])
  )
    .map((titulo) => ({ titulo, nome: cursoPorTitulo(titulo)?.nome || titulo }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  const cursoSelecionadoLabel =
    cursoSelecionado === "todos" ? "" : cursoPorTitulo(cursoSelecionado)?.nome || cursoSelecionado;

  const [regimeSelecionado, setRegimeSelecionado] = useState("todos");

  const itemsFiltrados = items.filter(
    (c) =>
      (c.ano_lectivo || ANO_LECTIVO) === anoSelecionado &&
      (cursoSelecionado === "todos" || c.curso === cursoSelecionado) &&
      (regimeSelecionado === "todos" || (c.turno || "Diurno") === regimeSelecionado)
  );

  // Resultados de exame e contas de estudante já ligados a cada candidatura
  // (supabase/candidatura-pauta-numeracao.sql) — dinâmico: assim que se
  // lança uma nota aqui, o Admitido/Não admitido e a pauta pública em
  // /resultados actualizam-se sozinhos, sem reescrever nada.
  const [pautaPorProtocolo, setPautaPorProtocolo] = useState<Record<string, PautaLigada>>(copiaCandidaturas?.pauta ?? {});
  const [turmaPorProtocolo, setTurmaPorProtocolo] = useState<Record<string, TurmaLigada>>(copiaCandidaturas?.turma ?? {});

  // Coluna "Resultados" — cada linha edita as suas próprias notas sempre
  // visíveis (ver LinhaNotas), por isso o "a gravar" é por candidatura, não
  // um único booleano partilhado por toda a lista.
  const [guardandoResultado, setGuardandoResultado] = useState<Set<string>>(new Set());
  const [criandoConta, setCriandoConta] = useState<Set<string>>(new Set());
  const [aviso, setAviso] = useState<{ texto: string; erro: boolean } | null>(null);

  // Fila de falhas de envio de e-mail — em vez de mostrar a senha só num
  // aviso de uma linha (que desaparece assim que a próxima acção acontece),
  // cada falha fica aqui até a secretaria a comunicar à mão. Isto aguenta
  // várias/todas as aprovações falharem em sequência sem perder nenhuma
  // senha pelo caminho. Só existe em memória desta sessão do browser —
  // nunca é guardado em disco, por serem senhas em texto simples.
  const [falhasEmail, setFalhasEmail] = useState<
    { protocolo: string; nome: string; numeroEstudante: string; email: string; passwordTemporaria: string }[]
  >([]);
  const [modalFalhasAberto, setModalFalhasAberto] = useState(false);

  const carregar = () => {
    listInscricoesGestao()
      .then((rows) => {
        setItems(
          [...rows].sort((a, b) => (a.nome || "").localeCompare(b.nome || "", "pt")) as CandidaturaItem[]
        );
        setCarregado(true);
      })
      .catch((err) => {
        if (isMissingTable(err)) setMissing(true);
        else setError(cmsError(err));
      });
    listPautaLigadaACandidaturas()
      .then((rows) => {
        const mapa: Record<string, PautaLigada> = {};
        for (const r of rows) {
          if (r.candidatura_protocolo) {
            mapa[r.candidatura_protocolo] = {
              id: r.id,
              nota_portugues: Number(r.nota_portugues),
              nota_historia: Number(r.nota_historia),
              publicado: r.publicado,
            };
          }
        }
        setPautaPorProtocolo(mapa);
      })
      .catch(() => {});
    listTurmaLigadaACandidaturas()
      .then((rows) => {
        const mapa: Record<string, TurmaLigada> = {};
        for (const r of rows) {
          if (r.candidatura_protocolo) mapa[r.candidatura_protocolo] = { numero_estudante: r.numero_estudante };
        }
        setTurmaPorProtocolo(mapa);
      })
      .catch(() => {});
  };

  useEffect(carregar, []);
  // Só em memória (e-mails e telefones não ficam no disco): ao voltar à secção mostra logo a última lista
  useEffect(() => {
    if (items.length) copiaCandidaturas = { items, pauta: pautaPorProtocolo, turma: turmaPorProtocolo };
  }, [items, pautaPorProtocolo, turmaPorProtocolo]);

  const toggleSelecionar = (protocolo: string) => {
    setSelecionados((prev) => {
      const novo = new Set(prev);
      if (novo.has(protocolo)) novo.delete(protocolo);
      else novo.add(protocolo);
      return novo;
    });
  };

  const todosSelecionados =
    itemsFiltrados.length > 0 && itemsFiltrados.every((c) => selecionados.has(c.protocolo));
  const toggleSelecionarTodos = () => {
    if (todosSelecionados) setSelecionados(new Set());
    else setSelecionados(new Set(itemsFiltrados.map((c) => c.protocolo)));
  };

  const eliminarSelecionados = async () => {
    if (selecionados.size === 0) return;
    if (
      !window.confirm(
        `Eliminar ${selecionados.size} candidatura${selecionados.size === 1 ? "" : "s"}? Esta acção não pode ser desfeita.`
      )
    )
      return;
    setEliminando(true);
    try {
      const res = await fetch("/api/candidaturas", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ protocolos: Array.from(selecionados) }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Não foi possível eliminar.");
      setSelecionados(new Set());
      carregar();
    } catch (err) {
      setAviso({ texto: err instanceof Error ? err.message : "Não foi possível eliminar.", erro: true });
    } finally {
      setEliminando(false);
    }
  };

  const atribuirSala = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/exame-salas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ protocolos: Array.from(selecionados), ...lugar }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Não foi possível atribuir a sala");
      setAviso({ texto: `Sala atribuída a ${json.atribuidos} candidatura(s)`, erro: false });
      setSelecionados(new Set());
      setLugar(null);
    } catch (err) {
      setAviso({ texto: err instanceof Error ? err.message : "Não foi possível atribuir a sala", erro: true });
    }
  };

  const guardarResultado = async (c: CandidaturaItem, notaPortuguesStr: string, notaHistoriaStr: string) => {
    const np = Number(notaPortuguesStr);
    const nh = Number(notaHistoriaStr);
    if (Number.isNaN(np) || Number.isNaN(nh) || np < 0 || np > 20 || nh < 0 || nh > 20) {
      setAviso({ texto: "Indique as duas notas, entre 0 e 20.", erro: true });
      return;
    }
    const cursoInfo = cursoPorTitulo(c.curso);
    if (!cursoInfo) {
      setAviso({ texto: `Curso "${c.curso}" não reconhecido — não foi possível gravar.`, erro: true });
      return;
    }
    const { apelido, nome } = separarNome(c.nome);
    setGuardandoResultado((prev) => new Set(prev).add(c.protocolo));
    try {
      await savePautaLinha({
        id: pautaPorProtocolo[c.protocolo]?.id,
        anoLectivo: c.ano_lectivo || ANO_LECTIVO,
        nivel: c.nivel || "Licenciatura",
        curso: cursoInfo.nome,
        regime: c.turno || "Diurno",
        apelido: apelido || c.nome,
        nome,
        notaPortugues: np,
        notaHistoria: nh,
        // Publicado de imediato — a pauta pública em /resultados passa a
        // reflectir este lançamento sem passo extra.
        publicado: true,
        candidaturaProtocolo: c.protocolo,
      });

      // Admitido directo (média ≥ 14) e ainda sem conta: atribui logo o
      // número de estudante seguinte e cria a conta — não é preciso um
      // segundo clique em "Criar conta" só porque a nota acabou de ficar
      // registada. Suplente (10 a 13,9) nunca cria conta sozinho — só por
      // repescagem manual, decidida pelo registo académico (botão
      // "Repescar" na coluna Conta).
      const media = mediaFinal(np, nh);
      const resultado = classificacao(media);
      const jaTemConta = Boolean(turmaPorProtocolo[c.protocolo]);
      if (resultado === "Admitido" && !jaTemConta) {
        setCriandoConta((prev) => new Set(prev).add(c.protocolo));
        try {
          const { numeroEstudante, emailEnviado, avisoEmail, passwordTemporaria } = await criarContaNucleo(c);
          if (!emailEnviado && passwordTemporaria) {
            registarFalhaEmail(c, numeroEstudante, passwordTemporaria);
          }
          // Só se avisa do que pede acção; a conta criada com sucesso não mostra mensagem
          setAviso(
            !emailEnviado && passwordTemporaria
              ? {
                  texto: `${c.nome} admitido/a — conta criada com o nº ${numeroEstudante}, mas o e-mail não foi enviado (${
                    avisoEmail || "falha desconhecida"
                  }). Adicionado à lista "Falhas de envio" — a senha fica lá até ser comunicada`,
                  erro: true,
                }
              : null
          );
        } catch (err) {
          setAviso({
            texto: `Resultado de ${c.nome} gravado (Admitido), mas a conta não foi criada automaticamente: ${
              err instanceof Error ? err.message : "erro desconhecido"
            }. Para tentar de novo, use o botão "Criar conta" em Pautas.`,
            erro: true,
          });
        } finally {
          setCriandoConta((prev) => {
            const novo = new Set(prev);
            novo.delete(c.protocolo);
            return novo;
          });
        }
      } else {
        // Gravado com sucesso não mostra mensagem
        setAviso(null);
      }
      carregar();
    } catch (err) {
      setAviso({ texto: err instanceof Error ? err.message : "Não foi possível gravar o resultado.", erro: true });
    } finally {
      setGuardandoResultado((prev) => {
        const novo = new Set(prev);
        novo.delete(c.protocolo);
        return novo;
      });
    }
  };

  /** Junta a fila de "Falhas de envio" (substitui uma entrada anterior da mesma candidatura, nunca duplica). */
  const registarFalhaEmail = (c: CandidaturaItem, numeroEstudante: string, passwordTemporaria: string) => {
    setFalhasEmail((prev) => [
      ...prev.filter((f) => f.protocolo !== c.protocolo),
      { protocolo: c.protocolo, nome: c.nome, numeroEstudante, email: c.email || "", passwordTemporaria },
    ]);
  };

  /**
   * Núcleo da criação de conta: gera o número seguinte e cria a conta de
   * estudante. Lança em caso de erro — quem chama decide como mostrar a
   * mensagem (usado tanto pelo botão "Criar conta" como automaticamente
   * assim que um resultado passa a "Admitido").
   */
  const criarContaNucleo = async (c: CandidaturaItem) => {
    const resultado = await criarContaEstudante({
      protocolo: c.protocolo,
      nome: c.nome,
      email: c.email,
      curso: c.curso,
      turno: c.turno,
      anoLectivo: c.ano_lectivo,
    });
    setTurmaPorProtocolo((prev) => ({
      ...prev,
      [c.protocolo]: { numero_estudante: resultado.numeroEstudante },
    }));
    return resultado;
  };

  /** Coluna "Resultados" — sempre editável (ver LinhaNotas), nunca precisa de um clique para "abrir" antes de corrigir. */
  const colunaNotas = (c: CandidaturaItem) => (
    <LinhaNotas
      c={c}
      pauta={pautaPorProtocolo[c.protocolo]}
      guardando={guardandoResultado.has(c.protocolo)}
      onGuardar={guardarResultado}
    />
  );

  /** Coluna "Média" — das duas notas gravadas */
  const colunaMedia = (c: CandidaturaItem) => {
    const pauta = pautaPorProtocolo[c.protocolo];
    if (!pauta) return <span className="text-navy-900/30">—</span>;
    const media = mediaFinal(pauta.nota_portugues, pauta.nota_historia);
    return <span className={media < 10 ? "text-red-600" : "text-navy-900"}>{media.toFixed(1)}</span>;
  };

  /** Coluna "Situação" — só leitura: Aprovado/Suplente/Chumbou a partir das notas gravadas, ou "—" sem notas ainda. */
  const colunaSituacao = (c: CandidaturaItem) => {
    // A gravar: as reticências ocupam o lugar do «—» (ou do resultado anterior)
    if (guardandoResultado.has(c.protocolo)) return <span className="text-leaf font-bold">…</span>;
    const pauta = pautaPorProtocolo[c.protocolo];
    if (!pauta) return <span className="text-navy-900/30">—</span>;
    const media = mediaFinal(pauta.nota_portugues, pauta.nota_historia);
    const resultado = classificacao(media);
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold ${
          corResultado(resultado).fundo
        } ${corResultado(resultado).texto}`}
      >
        {resultado}
      </span>
    );
  };

  return (
    <>
    {/* Selectores na barra de cima, como nas outras pautas */}
      <div className="lg:sticky lg:top-16 z-20 -mx-4 sm:-mx-5 -mt-4 sm:-mt-5 bg-navy-50 border-b border-navy-100 !px-4 sm:!px-5 !py-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="barra-duas flex flex-wrap items-center gap-3 max-sm:w-full">
          <Select
            value={anoSelecionado}
            onChange={(e) => {
              setAnoSelecionado(e.target.value);
              setSelecionados(new Set());
            }}
            aria-label="Ano"
            className="esj-field !w-28"
          >
            {anosDisponiveis.map((ano) => (
              <option key={ano} value={ano}>
                {ano}
              </option>
            ))}
          </Select>
          <Select
            value={cursoSelecionado}
            onChange={(e) => {
              setCursoSelecionado(e.target.value);
              setSelecionados(new Set());
            }}
            aria-label="Curso"
            className="esj-field !w-64"
          >
            <option value="todos">Todos os cursos</option>
            {cursosDisponiveis.map((curso) => (
              <option key={curso.titulo} value={curso.titulo}>
                {curso.nome}
              </option>
            ))}
          </Select>
          <Select
            value={regimeSelecionado}
            onChange={(e) => {
              setRegimeSelecionado(e.target.value);
              setSelecionados(new Set());
            }}
            aria-label="Regime"
            className="esj-field !w-48"
          >
            <option value="todos">Todos os regimes</option>
            <option value="Diurno">Laboral</option>
            <option value="Pós-laboral">Pós-laboral</option>
          </Select>
          {falhasEmail.length > 0 && (
            <button
              type="button"
              onClick={() => setModalFalhasAberto(true)}
              className="normal-case tracking-normal text-[11px] font-bold text-crimson hover:underline"
            >
              Falhas de envio ({falhasEmail.length})
            </button>
          )}
        </h2>
        {selecionados.size > 0 ? (
          <div className="flex items-center gap-3 normal-case tracking-normal">
            <span className="text-navy-900/70">
              {selecionados.size} selecionada{selecionados.size === 1 ? "" : "s"}
            </span>
            <button
              type="button"
              onClick={() => setLugar(lugar ? null : { escola: "", juri: "", sala: "" })}
              className="text-navy-900 hover:text-sky font-bold"
            >
              Atribuir sala
            </button>
            <button
              type="button"
              disabled={eliminando}
              onClick={() => void eliminarSelecionados()}
              className="inline-flex items-center gap-1 text-crimson hover:text-[#b32d2e] font-bold disabled:opacity-50"
            >
              <Trash2 size={12} /> {eliminando ? "A eliminar…" : "Eliminar"}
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
          <span className="text-xs font-bold text-navy-900">
            {itemsFiltrados.length} candidatura{itemsFiltrados.length === 1 ? "" : "s"}
          </span>
        )}
      </div>
    <div className="gestao-list-card mt-4 sm:mt-5">
      {missing && <SchemaInstall />}
      {error && <p className="px-4 py-2 text-sm text-crimson">{error}</p>}
      {aviso && (
        <p className={`px-4 py-2 text-xs font-semibold ${aviso.erro ? "text-crimson" : "text-leaf"}`}>{aviso.texto}</p>
      )}
      {lugar && selecionados.size > 0 && (
        <form onSubmit={atribuirSala} className="flex flex-wrap gap-2 px-4 py-2">
          {(["escola", "juri", "sala"] as const).map((campo) => (
            <input
              key={campo}
              required
              value={lugar[campo]}
              onChange={(e) => setLugar({ ...lugar, [campo]: e.target.value })}
              placeholder={{ escola: "Escola", juri: "Júri", sala: "Sala" }[campo]}
              aria-label={{ escola: "Escola", juri: "Júri", sala: "Sala" }[campo]}
              className="esj-field w-auto flex-1"
            />
          ))}
          <button type="submit" className="h-9 bg-sky hover:bg-crimson text-white font-bold text-xs px-4">
            Gravar
          </button>
        </form>
      )}
      {!carregado && items.length === 0 && !error && !missing ? (
        <p className="px-6 py-8 text-sm text-navy-900/55 italic"></p>
      ) : itemsFiltrados.length === 0 && !error && !missing ? (
        <p className="px-6 py-8 text-sm text-navy-900/55 italic">
          Ainda não há candidaturas em {anoSelecionado}
          {cursoSelecionadoLabel ? ` — ${cursoSelecionadoLabel}` : ""}.
        </p>
      ) : itemsFiltrados.length === 0 ? null : (
        <>
          <div className="overflow-x-auto">
            <table className="pauta-tabela w-full min-w-[900px] text-left text-[11px] border-collapse pauta-compacta [&_tr>*]:!px-[15px] [&_tr>*:first-child]:!px-2.5 [&_tr>*:not(:nth-child(4))]:w-px [&_tr>*:nth-child(5)]:!px-2 [&_tr>*:nth-child(8)]:!px-1 [&_tr>*]:whitespace-nowrap">
              <thead>
                <tr className="bg-cream/70 border-b border-navy-100 text-[11px] font-bold uppercase tracking-wider text-navy-900/70">
                  <th className="px-2 py-2.5 text-center w-8 border-r border-navy-100/60">
                    <input
                      type="checkbox"
                      checked={todosSelecionados}
                      onChange={toggleSelecionarTodos}
                      className="w-3 h-3 rounded-[2px] border-navy-300 accent-sky cursor-pointer"
                    />
                  </th>
                  <th className="col-n px-2 py-2.5 text-center whitespace-nowrap border-r border-navy-100/60">Nº</th>
                  <th className="px-2 py-2.5 whitespace-nowrap border-r border-navy-100/60" title="Nº de candidatura">Código</th>
                  <th className="px-2 py-2.5 whitespace-nowrap">Nome completo</th>
                  <th className="px-3 py-2.5 !text-center">Curso</th>
                  <th className="px-3 py-2.5">E-mail</th>
                  <th className="px-3 py-2.5">Resultados</th>
                  <th className="px-3 py-2.5 !text-center">Média</th>
                  <th className="px-3 py-2.5">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100">
                {itemsFiltrados.map((c, idx) => {
                  const selecionada = selecionados.has(c.protocolo);
                  return (
                    <tr
                      key={c.protocolo}
                      className={`transition-colors ${
                        selecionada
                          ? "bg-sky/10"
                          : idx % 2 === 1
                          ? "bg-slate-100/70 hover:bg-sky/5"
                          : "bg-white hover:bg-sky/5"
                      }`}
                    >
                      <td className="px-2 py-2 text-center border-r border-navy-100/60">
                        <input
                          type="checkbox"
                          checked={selecionada}
                          onChange={() => toggleSelecionar(c.protocolo)}
                          className="w-3 h-3 rounded-[2px] border-navy-300 accent-sky cursor-pointer"
                        />
                      </td>
                      <td className="px-2 py-2 text-center text-navy-900/50 font-mono whitespace-nowrap border-r border-navy-100/60">
                        {idx + 1}
                      </td>
                      <td className="px-2 py-2 font-mono font-bold text-sky whitespace-nowrap border-r border-navy-100/60">
                        {c.protocolo}
                      </td>
                      <td className="px-2 py-2 text-navy-900 whitespace-nowrap">
                        {apelidoNome(c.nome)}
                      </td>
                      <td className="px-3 py-2 text-center text-navy-900/70 font-mono font-bold" title={c.curso}>
                        {codigoCurso(c.curso)}
                      </td>
                      <td className="px-3 py-2 text-navy-900/70">
                        {c.email || "—"}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">{colunaNotas(c)}</td>
                      <td className="px-3 py-2 text-center whitespace-nowrap">{colunaMedia(c)}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{colunaSituacao(c)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>

    {/* MODAL: Falhas de envio — fila persistente de contas cujo e-mail
        falhou, para nunca se perder uma senha só porque a seguinte
        aprovação sobrescreveu o aviso de uma linha. */}
    {modalFalhasAberto && (
      <div className="fixed inset-0 bg-navy-900/50 z-[180] flex items-center justify-center p-4">
        <div className="bg-white border border-navy-100 w-full max-w-2xl p-[15px] space-y-4 animate-scale-in">
          <div className="flex items-center justify-between border-b border-navy-100 pb-3">
            <h3 className="font-serif font-bold text-navy-900 text-base flex items-center gap-2">
              <AlertTriangle size={16} className="text-crimson" /> Falhas de envio ({falhasEmail.length})
            </h3>
            <button
              type="button"
              onClick={() => setModalFalhasAberto(false)}
              className="text-navy-900/50 hover:text-navy-900"
            >
              <X size={18} />
            </button>
          </div>
          <p className="text-xs text-navy-900/60 leading-relaxed">
            Estas contas foram criadas, mas o e-mail com os dados de acesso não foi enviado — comunique cada uma à
            mão e depois marque como resolvida. Esta lista só existe nesta janela do navegador; se a fechar antes
            de comunicar, perde-se.
          </p>
          {falhasEmail.length === 0 ? (
            <p className="text-sm text-navy-900/50 italic py-6 text-center">Sem falhas pendentes.</p>
          ) : (
            <div className="space-y-2 max-h-[60vh] overflow-y-auto">
              {falhasEmail.map((f) => (
                <div key={f.protocolo} className="border border-navy-100 rounded p-3 text-xs space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-navy-900">{f.nome}</p>
                      <p className="text-navy-900/50">{f.email || "sem e-mail"}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setFalhasEmail((prev) => prev.filter((x) => x.protocolo !== f.protocolo))
                      }
                      className="shrink-0 text-navy-900/40 hover:text-leaf font-semibold"
                      title="Marcar como comunicada"
                    >
                      Resolvida
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-mono">
                    <span className="px-2 py-1 rounded bg-cream text-navy-900">Nº {f.numeroEstudante}</span>
                    <span className="px-2 py-1 rounded bg-cream text-navy-900">{f.passwordTemporaria}</span>
                    <button
                      type="button"
                      onClick={() =>
                        void navigator.clipboard
                          ?.writeText(
                            `Número de estudante: ${f.numeroEstudante}\nE-mail: ${f.email}\nSenha temporária: ${f.passwordTemporaria}`
                          )
                          .catch(() => {})
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-sky hover:bg-sky/10"
                      title="Copiar dados"
                    >
                      <Copy size={12} /> Copiar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-navy-100">
            <button
              type="button"
              onClick={() => setModalFalhasAberto(false)}
              className="px-3 py-2 border border-navy-100 text-xs font-semibold rounded text-navy-900/70 hover:bg-cream"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}

type SubscritorLinha = { email: string; telefone?: string | null; created_at: string };

function textoPdf(s: string) {
  let out = "";
  const t = s.replace(/[—–]/g, "-").replace(/[“”«»]/g, '"').replace(/’/g, "'");
  for (const ch of t) {
    const c = ch.codePointAt(0) ?? 63;
    if (c === 40 || c === 41 || c === 92) out += `\\${ch}`;
    else if (c >= 32 && c <= 126) out += ch;
    else if (c <= 255) out += `\\${c.toString(8).padStart(3, "0")}`;
    else out += "?";
  }
  return out;
}

function pdfListaSubscritores(linhas: SubscritorLinha[]) {
  const left = 48;
  const top = 792;
  const fundo = 48;
  const passo = 16;
  const paginas: string[] = [];
  let y = top;
  let stream = "";

  const linhaPdf = (txt: string, x: number, yy: number, tam: number) => {
    stream += `BT /F1 ${tam} Tf 1 0 0 1 ${x} ${yy} Tm (${textoPdf(txt)}) Tj ET\n`;
  };

  const cabecalho = () => {
    stream = "";
    y = top;
    linhaPdf("ESJ — Lista de subscritores", left, y, 14);
    y -= 22;
    linhaPdf("E-mail", left, y, 9);
    linhaPdf("Telemovel", left + 280, y, 9);
    linhaPdf("Data de registo", left + 400, y, 9);
    y -= 14;
  };

  cabecalho();
  for (const s of linhas) {
    if (y < fundo) {
      paginas.push(stream);
      cabecalho();
    }
    linhaPdf(s.email, left, y, 9);
    linhaPdf(s.telefone || "-", left + 280, y, 9);
    linhaPdf(new Date(s.created_at).toLocaleDateString("pt-PT"), left + 400, y, 9);
    y -= passo;
  }
  paginas.push(stream);

  const n = paginas.length;
  const firstContent = 4;
  const firstPage = 4 + n;
  const offsets: number[] = [];
  let body = "%PDF-1.4\n";
  const addObj = (num: number, raw: string) => {
    offsets[num] = body.length;
    body += `${num} 0 obj\n${raw}\nendobj\n`;
  };
  addObj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  addObj(2, `<< /Type /Pages /Kids [${paginas.map((_, i) => `${firstPage + i} 0 R`).join(" ")}] /Count ${n} >>`);
  addObj(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  paginas.forEach((s, i) => {
    addObj(firstContent + i, `<< /Length ${s.length} >>\nstream\n${s}endstream`);
  });
  paginas.forEach((_, i) => {
    addObj(
      firstPage + i,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${firstContent + i} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`
    );
  });
  const xrefPos = body.length;
  const last = firstPage + n - 1;
  let xref = `xref\n0 ${last + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= last; i += 1) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  body += `${xref}trailer\n<< /Size ${last + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return new Blob([body], { type: "application/pdf" });
}

function Subscritores({
  onAction,
  onEnviarSms,
}: {
  onAction: (m: string) => void;
  onEnviarSms?: (telefones: string[]) => void;
}) {
  const [items, setItems] = useState<
    { id: string; email: string; telefone?: string | null; created_at: string }[]
  >([]);
  const [escolhidos, setEscolhidos] = useState<string[]>([]);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [espera, setEspera] = useState("");

  const refresh = () => {
    listNewsletterGestao()
      .then((rows) => {
        // Ordem alfabética (A → Z) pelo e-mail (sem campo "nome" nos subscritores).
        const ordenados = [...rows].sort((a, b) => (a.email || "").localeCompare(b.email || "", "pt"));
        setItems(ordenados);
        setEscolhidos((prev) => prev.filter((id) => rows.some((r) => r.id === id)));
        setEspera("");
      })
      .catch((err) => {
        setEspera("Não foi possível carregar os subscritores");
        if (isMissingTable(err)) setMissing(true);
        else setError(cmsError(err));
      });
  };

  useEffect(() => {
    refresh();
  }, []);

  const todos = items.length > 0 && escolhidos.length === items.length;
  const alguns = escolhidos.length > 0 && !todos;
  const seleccionados = items.filter((s) => escolhidos.includes(s.id));

  const toggleUm = (id: string) => {
    setEscolhidos((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const baixarPdf = () => {
    const linhas = seleccionados.length > 0 ? seleccionados : items;
    if (linhas.length === 0) return;
    const blob = pdfListaSubscritores(linhas);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "subscritores.pdf";
    a.click();
    URL.revokeObjectURL(a.href);
    onAction("Lista descarregada em PDF.");
  };

  const eliminar = async (ids = escolhidos) => {
    if (ids.length === 0) return;
    if (!window.confirm(`Eliminar ${ids.length} subscritor(es)?`)) return;
    setBusy(true);
    try {
      await deleteNewsletter(ids);
      setEscolhidos((prev) => prev.filter((id) => !ids.includes(id)));
      refresh();
      onAction("Subscritores eliminados.");
    } catch (err) {
      onAction(cmsError(err));
    } finally {
      setBusy(false);
    }
  };

  const linha =
    "gestao-list-row grid grid-cols-[auto_2.5rem_minmax(0,1fr)_10rem_9rem_3.5rem] items-center gap-x-3";
  // Colunas separadas por uma linha vertical até ao e-mail (a coluna
  // identificadora — não há campo "nome" nos subscritores); as restantes
  // ficam livres, como na lista de docentes.
  const celulaComLinha = "self-stretch flex items-center border-r border-navy-100/60 pr-2";

  return (
    <div className="gestao-list-card">
      <div className="flex justify-end p-2 border-b border-navy-100">
        <button type="button" onClick={baixarPdf} disabled={items.length === 0} className="inline-flex items-center !h-[34px] !min-h-0 px-3 bg-white border border-[#2271b1] text-[#2271b1] text-sm font-semibold hover:bg-[#f6f7f7] disabled:opacity-50 whitespace-nowrap">
          Baixar PDF
        </button>
      </div>
      {items.length === 0 && <p className="px-5 py-8 text-center text-xs text-navy-900/50">{espera || "Ainda não há subscritores"}</p>}
      {missing && <SchemaInstall />}
      {error && <p className="text-sm text-crimson">{error}</p>}
      <ul>
        {items.length > 0 && (
          <li className={`${linha} gestao-list-header`}>
            <span className={celulaComLinha}>
              <input
                type="checkbox"
                checked={todos}
                ref={(el) => {
                  if (el) el.indeterminate = alguns;
                }}
                onChange={() => setEscolhidos(todos ? [] : items.map((s) => s.id))}
                aria-label="Seleccionar todos"
              />
            </span>
            <span className={`text-xs font-semibold text-navy-900 ${celulaComLinha}`}>Nº</span>
            {escolhidos.length > 0 ? (
              <span className={`flex flex-wrap items-center gap-3 min-w-0 ${celulaComLinha}`}>
                <span className="text-navy-900/70 font-semibold shrink-0">
                  {escolhidos.length} selecionado{escolhidos.length === 1 ? "" : "s"}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={baixarPdf}
                  className="text-[12px] text-sky hover:underline disabled:opacity-50 shrink-0"
                >
                  Baixar PDF
                </button>
                {onEnviarSms && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      const telefones = seleccionados
                        .map((s) => s.telefone)
                        .filter((t): t is string => !!t?.trim());
                      if (telefones.length === 0) {
                        onAction("Os seleccionados não têm telemóvel.");
                        return;
                      }
                      onEnviarSms(telefones);
                    }}
                    className="text-[12px] text-sky hover:underline disabled:opacity-50 shrink-0"
                  >
                    Enviar SMS
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void eliminar()}
                  title="Eliminar seleccionados"
                  aria-label="Eliminar seleccionados"
                  className="inline-flex items-center gap-1 text-crimson hover:text-[#b32d2e] font-bold disabled:opacity-50 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Eliminar
                </button>
                <button
                  type="button"
                  onClick={() => setEscolhidos([])}
                  className="text-navy-900/50 hover:text-navy-900 font-semibold shrink-0"
                >
                  Cancelar
                </button>
              </span>
            ) : (
              <span className={`text-xs font-semibold text-navy-900 ${celulaComLinha}`}>E-mail</span>
            )}
            <span className="text-xs font-semibold text-navy-900">Telemóvel</span>
            <span className="text-xs font-semibold text-navy-900">Data de registo</span>
            <span className="text-xs font-semibold text-navy-900 text-right">Acção</span>
          </li>
        )}
        {items.map((s, i) => (
          <li key={s.id} className={linha}>
            <span className={celulaComLinha}>
              <input
                type="checkbox"
                checked={escolhidos.includes(s.id)}
                onChange={() => toggleUm(s.id)}
                aria-label={s.email}
              />
            </span>
            <span className={`text-xs text-navy-900/50 font-mono ${celulaComLinha}`}>{i + 1}</span>
            <span className={`min-w-0 truncate text-sm text-navy-900 ${celulaComLinha}`}>{s.email}</span>
            <span className="text-sm text-navy-900/80">{s.telefone || "—"}</span>
            <span className="text-[11px] text-navy-900/50">
              {new Date(s.created_at).toLocaleDateString("pt-PT")}
            </span>
            <span className="flex items-center justify-end">
              <button
                type="button"
                disabled={busy}
                onClick={() => void eliminar([s.id])}
                title="Eliminar"
                aria-label="Eliminar"
                className="text-crimson hover:text-[#b32d2e] disabled:opacity-50 p-0.5"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Anuncios({
  onAction,
  bloqueado,
}: {
  onAction: (m: string) => void;
  bloqueado?: { telefones: string[] } | null;
}) {
  const [espera, setEspera] = useState("");
  const [items, setItems] = useState<
    { id: string; destinatarios: string; assunto: string; mensagem: string }[]
  >([]);
  const [situacao, setSituacao] = useState("");
  const [alunos, setAlunos] = useState<{ turma: AlunoSms[]; registos: SituacaoSms[] }>({ turma: [], registos: [] });
  const [inscricoes, setInscricoes] = useState<
    { protocolo: string | null; telefone: string | null; curso: string | null; delegacao: string | null }[]
  >([]);
  const [subscritores, setSubscritores] = useState<{ telefone?: string | null }[]>([]);
  const [destinatarios, setDestinatarios] = useState(
    bloqueado?.telefones.length ? "Subscritores" : "Todos os estudantes"
  );
  const [assunto, setAssunto] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [extra, setExtra] = useState(
    bloqueado?.telefones.length ? bloqueado.telefones.join("\n") : ""
  );
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);
  const [smsOk, setSmsOk] = useState<boolean | null>(null);

  const refresh = () => {
    listAnunciosGestao("sms")
      .then((rows) => {
        setItems(rows);
        setMissing(false);
        setEspera("");
      })
      .catch((err) => {
        if (isMissingTable(err)) setMissing(true);
        setEspera(isMissingTable(err) ? "" : "Não foi possível carregar");
      });
  };

  useEffect(() => {
    refresh();
    listTelefonesInscricoes()
      .then(setInscricoes)
      .catch(() => setInscricoes([]));
    const base = createBrowserSupabase();
    void Promise.all([
      base.from("turma_estudantes").select("numero_estudante, candidatura_protocolo"),
      fetch("/api/propinas?situacao=1", { cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject())),
    ]).then(([t, r]) => setAlunos({ turma: t.data ?? [], registos: r.situacoes })).catch(() => {});
    listNewsletterGestao()
      .then(setSubscritores)
      .catch(() => setSubscritores([]));
    fetch("/api/sms")
      .then((res) => res.json())
      .then((data) => setSmsOk(Boolean(data.configurado)))
      .catch(() => setSmsOk(false));
  }, []);

  const numeros =
    destEhSubscritores(destinatarios) && bloqueado?.telefones.length
      ? telemoveisDeContactos([], extra)
      : destEhSubscritores(destinatarios)
        ? telemoveisDeContactos(
            subscritores.map((s) => s.telefone),
            extra
          )
        : telemoveisUnicos(filtrarPorSituacao(inscricoes, situacao, alunos.turma, alunos.registos), destinatarios, extra);
  const conta = segmentosSms(mensagem);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!mensagem.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destinatarios,
          situacao,
          assunto: assunto.trim(),
          mensagem: mensagem.trim(),
          extra,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Não foi possível enviar o SMS.");
      setAssunto("");
      setMensagem("");
      setExtra("");
      refresh();
      onAction(
        data.falhados
          ? `SMS enviado a ${data.enviados} de ${data.total} ${destEhSubscritores(destinatarios) ? "subscritores" : "estudantes"}.`
          : `SMS enviado a ${data.enviados} ${destEhSubscritores(destinatarios) ? "subscritor(es)" : "estudante(s)"}.`
      );
    } catch (error) {
      if (isMissingTable(error)) setMissing(true);
      onAction(cmsError(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-[1fr_300px] gap-5 items-start">
      <form className="bg-white border border-navy-100 p-8 space-y-4" onSubmit={onSubmit}>
        <h2 className="font-serif text-lg md:text-xl lg:text-2xl font-bold text-navy-900">SMS aos estudantes</h2>
        <p className="text-sm text-navy-900/65 leading-relaxed">
          A mensagem sai para os telemóveis das pré-inscrições. Números de Moçambique
          (82–87) são normalizados automaticamente.
        </p>
        {missing && <SchemaInstall />}
        {smsOk === false && (
          <div className="border border-navy-100 bg-cream p-4 text-sm text-navy-900/80 leading-relaxed">
            Para activar o envio, defina no servidor{" "}
            <span className="font-semibold">TWILIO_ACCOUNT_SID</span>,{" "}
            <span className="font-semibold">TWILIO_AUTH_TOKEN</span> e{" "}
            <span className="font-semibold">TWILIO_FROM</span> (número Twilio com
            envio para Moçambique). Em alternativa,{" "}
            <span className="font-semibold">SMS_API_URL</span>,{" "}
            <span className="font-semibold">SMS_API_TOKEN</span> e{" "}
            <span className="font-semibold">SMS_FROM</span>.
          </div>
        )}
        <div className="block">
          <span className="block text-sm font-bold text-navy-900 mb-1.5">Destinatários</span>
          <div className="grid sm:grid-cols-2 gap-3">
          <Select
            aria-label="Curso"
            name="destinatarios"
            className="esj-field"
            value={destinatarios}
            onChange={(e) => setDestinatarios(e.target.value)}
          >
            <option>Todos os estudantes</option>
            <option>Maputo — Sede</option>
            <option>Licenciatura em Jornalismo</option>
            <option>Licenciatura em Publicidade e Marketing</option>
            <option>Licenciatura em Relações Públicas</option>
            <option>Licenciatura em Biblioteconomia e Documentação</option>
            <option>Subscritores</option>
          </Select>
          <Select aria-label="Situação" name="situacao" className="esj-field" value={situacao} disabled={destEhSubscritores(destinatarios)} onChange={(e) => setSituacao(e.target.value)}>
            {SITUACOES_SMS.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </Select>
          </div>
          <span className="mt-1.5 block text-xs text-navy-900/55">
            {numeros.length} telemóvel(eis) neste grupo
          </span>
        </div>
        <label className="block">
          <span className="block text-sm font-bold text-navy-900 mb-1.5">Assunto interno</span>
          <input
            name="assunto"
            className="esj-field"
            placeholder="Referência na gestão (não vai no SMS)"
            value={assunto}
            onChange={(e) => setAssunto(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="block text-sm font-bold text-navy-900 mb-1.5">Mensagem</span>
          <textarea
            name="mensagem"
            required
            className="esj-field-area"
            placeholder="Texto do SMS"
            value={mensagem}
            onChange={(e) => setMensagem(e.target.value)}
          />
          <span className="mt-1.5 block text-xs text-navy-900/55">
            {conta.caracteres} caracteres
            {conta.segmentos > 0 ? ` · ${conta.segmentos} SMS` : ""}
          </span>
        </label>
        <label className="block">
          <span className="block text-sm font-bold text-navy-900 mb-1.5">
            Números extra (opcional)
          </span>
          <textarea
            name="extra"
            className="esj-field !h-auto min-h-[5.5rem] py-2.5 resize-y"
            placeholder="Um número por linha, se precisar de acrescentar"
            value={extra}
            onChange={(e) => setExtra(e.target.value)}
          />
        </label>
        <button
          type="submit"
          disabled={busy || smsOk === false || numeros.length === 0 || !mensagem.trim()}
          className="bg-leaf hover:bg-crimson disabled:opacity-60 inline-flex h-9 items-center whitespace-nowrap text-white font-semibold text-xs tracking-wide px-4 transition-colors"
        >
          {busy ? "A ENVIAR…" : "ENVIAR SMS"}
        </button>
      </form>
      <aside className="bg-white border border-navy-100 p-6">
        <h3 className="font-serif font-bold text-navy-900">SMS enviados</h3>
        <ul className="mt-4 space-y-3 text-sm">
          {items.length === 0 && (
            <li className="text-navy-900/50">{espera || "Ainda sem envios"}</li>
          )}
          {items.map((a) => (
            <li key={a.id}>
              <span className="block font-semibold text-navy-900">{a.assunto}</span>
              <span className="text-navy-900/55 text-xs">{a.destinatarios}</span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
