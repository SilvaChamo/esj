"use client";

import React, { useEffect, useState } from "react";
import { gravarCache, lerCache } from "@/lib/cache-local";
import Link from "next/link";
import Image from "next/image";
import {
  Calendar,
  Clock,
  MapPin,
  ChevronRight,
  User,
  FileText,
  CheckCircle2,
  X,
  ArrowLeft,
  Image as ImageIcon,
  Share2,
  Download,
  Award,
  Sparkles,
  Check,
  Filter,
} from "lucide-react";
import { FotoACarregar } from "@/components/Carregando";
import {
  EVENTO_TIPOS,
  formatDataEvento,
  labelTipoEvento,
  listEventosPublicos,
  partesDataEvento,
  type EventoEsj,
  type EventoTipo,
  eventoMissingTable,
} from "@/lib/eventos-esj";
import Select from "@/components/Select";

// Rich dataset for all 3 ESJ event categories
const DEFAULT_EVENTS_DATA = {
  featured: {
    id: "conf-inter-2026",
    slug: "conferencia-internacional-2026",
    tipo: "conferencia" as EventoTipo,
    title: "Conferência Internacional de Jornalismo & Comunicação Disruptiva",
    subtitle: "Transformação Digital, Inteligência Artificial e a Ética na Informação",
    date: "15 a 17 de Outubro, 2026",
    location: "Auditório Principal da ESJ, Maputo & Online",
    time: "08:30 - 17:00 (GMT+2)",
    badge: "Destaque Anual",
    image: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80",
    description:
      "O maior encontro académico e profissional de comunicação em Moçambique. Reunindo especialistas internacionais, investigadores, estudantes e profissionais dos media para debater os desafios da era digital",
  },
  categories: [
    {
      id: "conferencia" as EventoTipo,
      title: "Conferências Internacionais",
      tag: "Académico & Científico",
      description:
        "Debates globais com oradores internacionais sobre tendências, inovação e o futuro do jornalismo e ciência da informação",
      count: "Edição de Outubro 2026",
      href: "/eventos/conferencia-internacional",
      color: "border-sky",
      highlights: ["Oradores Internacionais", "Comunicações Científicas", "Certificação Internacional"],
    },
    {
      id: "semana" as EventoTipo,
      title: "Semana da Comunicação e Informação",
      tag: "Prático & Universitário",
      description:
        "Workshops práticos, feira de projetos académicos, masterclasses com profissionais da indústria e mostra de talentos da ESJ",
      count: "Edição de Novembro 2026",
      href: "/eventos/semana-da-comunicacao",
      color: "border-leaf",
      highlights: ["Workshops Práticos", "Feira de Talentos", "Masterclasses com Profissionais"],
    },
    {
      id: "coloquio" as EventoTipo,
      title: "Colóquios e Seminários Académicos",
      tag: "Investigação & Debates",
      description:
        "Sessões periódicas de apresentação de pesquisas de docentes, defesa de teses de licenciatura e debates sobre ética e sociedade",
      count: "3 Próximas Sessões",
      href: "/eventos/coloquios",
      color: "border-crimson",
      highlights: ["Apresentação de Teses", "Debates Deontológicos", "Sessões Periódicas"],
    },
  ],
  upcoming: [
    {
      id: "conf-inter-2026",
      tipo: "conferencia" as EventoTipo,
      title: "X Conferência Internacional da ESJ",
      date: "15 Out, 2026",
      time: "08:30 - 17:00",
      location: "Auditório ESJ, Maputo",
      type: "Conferência Internacional",
      status: "Inscrições Abertas",
      description: "Debate central sobre Inteligência Artificial, Ética e o Futuro das Redacções em Moçambique e África",
    },
    {
      id: "workshop-factcheck",
      tipo: "semana" as EventoTipo,
      title: "Workshop: Fact-Checking e Combate à Desinformação em Redes Sociais",
      date: "04 Nov, 2026",
      time: "14:00 - 17:30",
      location: "Laboratório Digital 2",
      type: "Semana da Comunicação",
      status: "Brevemente",
      description: "Capacitação prática com ferramentas avançadas de verificação de factos para estudantes e jornalistas",
    },
    {
      id: "seminario-radio",
      tipo: "coloquio" as EventoTipo,
      title: "Seminário: O Futuro do Podcasting e Rádio Comunitária",
      date: "22 Nov, 2026",
      time: "09:00 - 13:00",
      location: "Estúdio de Rádio ESJ",
      type: "Colóquios & Seminários",
      status: "Brevemente",
      description: "Discussão científica sobre a sustentabilidade e convergência digital das rádios comunitárias",
    },
  ],
  pastEditions: [
    {
      year: "2025",
      theme: "Media Digitais e Democracia Participativa em África",
      attendees: "450+",
      papers: "28",
    },
    {
      year: "2024",
      theme: "Jornalismo de Investigação na Era da Sobrecarga Informativa",
      attendees: "380+",
      papers: "22",
    },
    {
      year: "2023",
      theme: "A Rádio e a Televisão Pública no Contexto do Streaming",
      attendees: "310+",
      papers: "19",
    },
  ],
  gallery: [
    {
      url: "https://images.unsplash.com/photo-1475721027785-f74eccf877e2?auto=format&fit=crop&w=600&q=80",
      caption: "Sessão Plenária de Abertura - Edição Anterior",
    },
    {
      url: "https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=600&q=80",
      caption: "Painel de Debate com Oradores Internacionais",
    },
    {
      url: "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=600&q=80",
      caption: "Apresentação de Comunicações Científicas",
    },
    {
      url: "https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=600&q=80",
      caption: "Workshop Prático com Estudantes e Profissionais",
    },
  ],
  schedule: [
    {
      time: "08:30 - 09:30",
      title: "Credenciamento e Café de Boas-Vindas",
      detail: "Acreditação dos participantes e entrega do kit da conferência no átrio principal",
    },
    {
      time: "09:30 - 10:30",
      title: "Cerimónia Oficial de Abertura",
      detail: "Discurso de abertura pela Direcção da ESJ e Entidades Convidadas",
    },
    {
      time: "10:30 - 12:00",
      title: "Painel 1: IA e o Futuro das Redacções em África",
      detail: "Moderação: Prof. Dr. Armando Nhantumbo | Oradores convidados internacionais e nacionais",
    },
    {
      time: "12:00 - 13:30",
      title: "Almoço Livre & Sessão de Posters Científicos",
      detail: "Exposição dos trabalhos de investigação no átrio central",
    },
    {
      time: "13:30 - 15:30",
      title: "Painel 2: Ética, Desinformação e Literacia Mediática",
      detail: "Debate interativo com estudos de caso do ecossistema informativo regional",
    },
    {
      time: "15:30 - 16:30",
      title: "Apresentação da Declaração Final e Encerramento",
      detail: "Síntese das conclusões da conferência e entrega dos certificados digitais",
    },
  ],
};

export default function EventosHubClient() {
  const [lista, setLista] = useState<EventoEsj[]>([]);
  const [loading, setLoading] = useState(true);

  // Active Category Filter: 'todos' | 'conferencia' | 'semana' | 'coloquio'
  const [activeCategory, setActiveCategory] = useState<"todos" | EventoTipo>("todos");

  // Modals state
  const [eventoInscricao, setEventoInscricao] = useState<{ titulo: string; tipo: EventoTipo } | null>(null);
  const [aEnviar, setAEnviar] = useState(false);
  const [erroInscricao, setErroInscricao] = useState("");
  const [emailEnviado, setEmailEnviado] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [selectedYear, setSelectedYear] = useState("2025");
  const [registerSuccess, setRegisterSuccess] = useState(false);
  const [showDetailView, setShowDetailView] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    institution: "",
    category: "Estudante ESJ",
    modality: "Presencial",
  });

  useEffect(() => {
    const copia = lerCache<EventoEsj[]>("eventos");
    if (copia) setLista(copia);
    listEventosPublicos()
      .then((res) => {
        setLista(res);
        gravarCache("eventos", res);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const abrirInscricao = (titulo: string, tipo: EventoTipo) => {
    setErroInscricao("");
    setRegisterSuccess(false);
    setEventoInscricao({ titulo, tipo });
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventoInscricao || aEnviar) return;
    setAEnviar(true);
    setErroInscricao("");
    const res = await fetch("/api/eventos-inscricao", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        evento: eventoInscricao.titulo,
        tipo: eventoInscricao.tipo,
        nome: formData.fullName,
        email: formData.email,
        telefone: formData.phone,
        categoria: formData.category,
        modalidade: formData.modality,
      }),
    }).catch(() => null);
    const json = await res?.json().catch(() => null);
    setAEnviar(false);
    if (!res?.ok) {
      setErroInscricao(json?.error || "Não foi possível enviar a inscrição");
      return;
    }
    setEmailEnviado(Boolean(json?.emailEnviado));
    setRegisterSuccess(true);
    setTimeout(() => {
      setRegisterSuccess(false);
      setEventoInscricao(null);
      setFormData({
        fullName: "",
        email: "",
        phone: "",
        institution: "",
        category: "Estudante ESJ",
        modality: "Presencial",
      });
    }, 2500);
  };

  // O destaque anual é a próxima conferência; sem ela, o evento mais recente
  const eventoPrincipal = lista.find((e) => e.tipo === "conferencia" && e.estado === "proximo") || lista[0] || null;
  const inscreverNoDestaque = () =>
    abrirInscricao(eventoPrincipal?.titulo || DEFAULT_EVENTS_DATA.featured.title, eventoPrincipal?.tipo || "conferencia");

  // Filter upcoming events based on selected category tab
  const upcomingEventsFiltered = activeCategory === "todos"
    ? DEFAULT_EVENTS_DATA.upcoming
    : DEFAULT_EVENTS_DATA.upcoming.filter((e) => e.tipo === activeCategory);

  return (
    <>
      {/* Visual Header / Hero Destaque de Evento - Perfectly aligned with mx-auto max-w-7xl px-4 */}
      <section className="relative overflow-hidden text-white bg-gradient-to-br from-navy-900 from-0% via-navy-900 via-60% to-sky-700 py-12 md:py-16 border-b border-navy-800">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/Bg1.webp"
          alt=""
          aria-hidden="true"
          style={{ position: "absolute", bottom: 0, left: 0, right: 0, width: "100%", opacity: 0.1, pointerEvents: "none" }}
          className="pointer-events-none select-none absolute inset-x-0 bottom-0 w-full opacity-10"
        />
        <div className="mx-auto max-w-7xl px-4 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky/20 text-sky-300 text-xs font-bold uppercase tracking-wider mb-4 border border-sky/30">
            <Award size={14} />
            {DEFAULT_EVENTS_DATA.featured.badge}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-4">
              <h1 className="font-serif text-[clamp(18px,6vw,24px)] sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-tight">
                {eventoPrincipal ? eventoPrincipal.titulo : DEFAULT_EVENTS_DATA.featured.title}
              </h1>
              <p className="text-base sm:text-lg text-white/80 leading-relaxed font-sans">
                {eventoPrincipal
                  ? eventoPrincipal.resumo || eventoPrincipal.descricao
                  : DEFAULT_EVENTS_DATA.featured.subtitle}
              </p>

              <div className="flex flex-wrap gap-4 text-xs sm:text-sm text-white/90 pt-2">
                <div className="flex items-center gap-2 bg-white/10 px-3.5 py-2 rounded-sm border border-white/10">
                  <Calendar size={16} className="text-sky" />
                  <span>
                    {eventoPrincipal
                      ? formatDataEvento(eventoPrincipal.data_inicio)
                      : DEFAULT_EVENTS_DATA.featured.date}
                  </span>
                </div>
                <div className="flex items-center gap-2 bg-white/10 px-3.5 py-2 rounded-sm border border-white/10">
                  <MapPin size={16} className="text-sky" />
                  <span>
                    {eventoPrincipal?.local || DEFAULT_EVENTS_DATA.featured.location}
                  </span>
                </div>
                {(eventoPrincipal?.hora || DEFAULT_EVENTS_DATA.featured.time) && (
                  <div className="flex items-center gap-2 bg-white/10 px-3.5 py-2 rounded-sm border border-white/10">
                    <Clock size={16} className="text-sky" />
                    <span>
                      {eventoPrincipal?.hora || DEFAULT_EVENTS_DATA.featured.time}
                    </span>
                  </div>
                )}
              </div>

              <div className="pt-4 flex flex-wrap gap-4">
                <button
                  type="button"
                  onClick={() => setShowDetailView((v) => !v)}
                  className="esj-btn-hover bg-crimson text-white font-bold px-6 py-3 text-xs tracking-widest uppercase transition border border-crimson inline-flex items-center gap-2 shadow-md"
                >
                  <span className="text-white">{showDetailView ? "Ocultar Detalhes" : "Ver Detalhes do Evento"}</span>
                  <ChevronRight size={16} className="text-white" />
                </button>
                <button
                  type="button"
                  onClick={inscreverNoDestaque}
                  className="esj-btn-hover bg-sky text-white font-bold px-6 py-3 text-xs tracking-widest uppercase transition inline-flex items-center gap-2 shadow-md"
                >
                  <User size={16} />
                  Garantir Vaga / Inscrição
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative rounded-sm overflow-hidden shadow-2xl border-2 border-white/10 group">
                <img
                  src={eventoPrincipal?.cartaz_url || DEFAULT_EVENTS_DATA.featured.image}
                  alt="Destaque de Evento ESJ"
                  className="w-full h-80 sm:h-96 object-cover transform group-hover:scale-105 transition duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-navy-900/90 via-transparent to-transparent flex items-end p-5">
                  <span className="text-xs text-white/80 font-medium">
                    Fotografia: Auditório Principal da ESJ · Maputo
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Painel Expansível de Detalhes do Evento */}
      {showDetailView && (
        <section className="bg-white border-b border-navy-100 py-10 animate-fadeIn">
          <div className="mx-auto max-w-7xl px-4 space-y-8">
            <div className="flex items-center justify-between border-b border-navy-100 pb-4">
              <div>
                <span className="text-xs font-bold text-sky uppercase tracking-widest">
                  Ficha do Evento
                </span>
                <h2 className="font-serif text-lg md:text-xl lg:text-2xl font-bold text-navy-900 mt-1">
                  Sobre a Conferência Internacional
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowDetailView(false)}
                className="text-xs text-navy-900/60 hover:text-navy-900 font-bold flex items-center gap-1"
              >
                <X size={16} /> Fechar
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-8 space-y-6 text-navy-900/80 leading-relaxed text-sm">
                <p>
                  A <strong>Conferência Internacional da Escola Superior de Jornalismo (ESJ)</strong> afirma-se como um espaço privilegiado para reflexão crítica, intercâmbio científico e consolidação de boas práticas no domínio da comunicação social em Moçambique e na região da SADC
                </p>
                <p>
                  Num ecossistema caracterizado pela rápida expansão da Inteligência Artificial e proliferação de plataformas digitais, surgem novos desafios éticos e deontológicos. Esta edição junta académicos, jornalistas, investigadores e estudantes para discutir o papel social do jornalismo na salvaguarda da democracia
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="p-4 bg-cream border border-navy-100 rounded-sm">
                    <h4 className="font-serif font-bold text-navy-900 text-sm mb-1">
                      Objetivos Académicos
                    </h4>
                    <p className="text-xs text-navy-900/70">
                      Fomentar a produção científica nacional e partilha de investigações empíricas sobre os media
                    </p>
                  </div>
                  <div className="p-4 bg-cream border border-navy-100 rounded-sm">
                    <h4 className="font-serif font-bold text-navy-900 text-sm mb-1">
                      Impacto Profissional
                    </h4>
                    <p className="text-xs text-navy-900/70">
                      Capacitar profissionais com ferramentas modernas e diretrizes éticas para o ambiente digital
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-4 bg-cream p-6 border border-navy-100 space-y-4">
                <h3 className="font-serif font-bold text-navy-900 text-sm sm:text-base border-b border-navy-100 pb-2">
                  Informações Rápidas
                </h3>
                <div className="space-y-3 text-xs text-navy-900/80">
                  <div className="flex items-start gap-2">
                    <Calendar size={16} className="text-sky shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-navy-900">Datas:</strong>
                      {DEFAULT_EVENTS_DATA.featured.date}
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin size={16} className="text-sky shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-navy-900">Local:</strong>
                      {DEFAULT_EVENTS_DATA.featured.location}
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Clock size={16} className="text-sky shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-navy-900">Horário:</strong>
                      {DEFAULT_EVENTS_DATA.featured.time}
                    </div>
                  </div>
                </div>

                <div className="pt-3 space-y-2">
                  <button
                    type="button"
                    onClick={inscreverNoDestaque}
                    className="esj-btn-hover w-full bg-crimson text-white font-bold py-2.5 px-4 text-xs tracking-widest uppercase transition"
                  >
                    Inscrever-se Agora
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowScheduleModal(true)}
                    className="esj-btn-hover w-full bg-white text-navy-900 border border-navy-100 font-bold py-2.5 px-4 text-xs tracking-widest uppercase transition flex items-center justify-center gap-1.5"
                  >
                    <FileText size={14} /> Ver Programa Completo
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Categorias de Eventos (AGENDA ACADÉMICA com as 3 áreas reunidas) */}
      <section className="bg-white border-b border-navy-100">
        <div className="mx-auto max-w-7xl px-4 py-14 md:py-20">
          <div className="text-center max-w-3xl mx-auto mb-10">
            <p className="text-xs font-bold text-sky uppercase tracking-widest mb-2">
              AGENDA ACADÉMICA ESJ
            </p>
            <h2 className="font-serif text-[clamp(14px,4.5vw,24px)] font-bold text-navy-900 sm:text-4xl">
              As 3 Grandes Áreas de <span className="text-sky">Eventos</span> da ESJ
            </h2>
            <p className="mt-3 text-navy-900/65 text-sm leading-relaxed">
              Conferências Internacionais, Semana da Comunicação e Colóquios Académicos reunidos numa única plataforma editorial
            </p>
          </div>

          {/* Tab Filter Controls */}
          <div className="flex flex-wrap justify-center gap-2 mb-10 border-b border-navy-100 pb-4">
            <button
              type="button"
              onClick={() => setActiveCategory("todos")}
              className={`px-4 py-2 text-xs font-bold uppercase tracking-wider transition border ${activeCategory === "todos"
                  ? "bg-navy-900 text-white border-navy-900"
                  : "bg-cream text-navy-900 border-navy-100 hover:bg-navy-50"
                }`}
            >
              Todas as Áreas
            </button>
            <button
              type="button"
              onClick={() => setActiveCategory("conferencia")}
              className={`px-4 py-2 text-xs font-bold uppercase tracking-wider transition border ${activeCategory === "conferencia"
                  ? "bg-navy-900 text-white border-navy-900"
                  : "bg-cream text-navy-900 border-navy-100 hover:bg-navy-50"
                }`}
            >
              Conferências Internacionais
            </button>
            <button
              type="button"
              onClick={() => setActiveCategory("semana")}
              className={`px-4 py-2 text-xs font-bold uppercase tracking-wider transition border ${activeCategory === "semana"
                  ? "bg-navy-900 text-white border-navy-900"
                  : "bg-cream text-navy-900 border-navy-100 hover:bg-navy-50"
                }`}
            >
              Semana da Comunicação
            </button>
            <button
              type="button"
              onClick={() => setActiveCategory("coloquio")}
              className={`px-4 py-2 text-xs font-bold uppercase tracking-wider transition border ${activeCategory === "coloquio"
                  ? "bg-navy-900 text-white border-navy-900"
                  : "bg-cream text-navy-900 border-navy-100 hover:bg-navy-50"
                }`}
            >
              Colóquios & Seminários
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {DEFAULT_EVENTS_DATA.categories
              .filter((cat) => activeCategory === "todos" || cat.id === activeCategory)
              .map((cat) => (
                <div
                  key={cat.id}
                  className={`bg-cream border border-navy-100 p-6 md:p-8 flex flex-col justify-between esj-card-move group relative border-t-4 ${cat.color}`}
                >
                  <div>
                    <span className="text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-sm bg-navy-900/10 text-navy-900">
                      {cat.tag}
                    </span>
                    <h3 className="font-serif text-[15px] sm:text-lg lg:text-xl font-bold text-navy-900 mt-4 mb-2 group-hover:text-sky transition-colors">
                      {cat.title}
                    </h3>
                    <p className="text-navy-900/70 text-xs sm:text-sm leading-relaxed mb-4">
                      {cat.description}
                    </p>

                    <ul className="space-y-1.5 mb-6">
                      {cat.highlights.map((h, i) => (
                        <li key={i} className="text-xs text-navy-900/80 flex items-center gap-2">
                          <Check size={14} className="text-leaf shrink-0" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-navy-100 flex items-center justify-between mt-auto">
                    <span className="text-xs font-semibold text-leaf">{cat.count}</span>
                    <Link
                      href={cat.href}
                      className="text-xs font-bold text-navy-900 hover:text-crimson uppercase tracking-wide flex items-center gap-1 transition"
                    >
                      Ver Página Completa <ChevronRight size={16} />
                    </Link>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </section>

      {/* Calendário Activo: Próximos Eventos - Perfectly aligned with mx-auto max-w-7xl px-4 */}
      <section className="mx-auto max-w-7xl px-4 py-14 md:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10">
          <div>
            <p className="text-xs font-bold text-sky uppercase tracking-widest mb-1">
              CALENDÁRIO ACTIVO
            </p>
            <h2 className="font-serif text-[clamp(18px,4.8vw,24px)] md:text-3xl font-bold text-navy-900">
              {activeCategory === "todos"
                ? "Próximos Eventos da ESJ"
                : `Próximos Eventos: ${activeCategory === "conferencia"
                  ? "Conferências Internacionais"
                  : activeCategory === "semana"
                    ? "Semana da Comunicação"
                    : "Colóquios & Seminários"
                }`}
            </h2>
          </div>
          <p className="text-navy-900/60 text-xs sm:text-sm mt-2 md:mt-0">
            Inscreva-se antecipadamente para garantir lugar e certificado de participação
          </p>
        </div>

        {loading ? (
          <p className="text-sm text-navy-900/50 py-6">A carregar próximos eventos…</p>
        ) : (
          <div className="space-y-4">
            {upcomingEventsFiltered.map((evt) => (
              <div
                key={evt.id}
                className="bg-white border border-navy-100 p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6 hover:border-sky transition"
              >
                <div className="flex items-start gap-4 sm:gap-5">
                  <div className="shrink-0 w-20 h-20 sm:w-24 sm:h-24 bg-navy-900 text-white flex flex-col items-center justify-center text-center">
                    <span className="text-xs uppercase font-bold text-sky-300">DATA</span>
                    <span className="text-2xl sm:text-3xl font-serif font-bold leading-tight">
                      {evt.date.split(" ")[0]}
                    </span>
                    <span className="text-[10px] text-white/70">{evt.date.split(" ")[1]}</span>
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className="text-[10px] font-bold text-navy-900 bg-navy-50 border border-navy-100 px-2 py-0.5 uppercase tracking-wider">
                        {evt.type}
                      </span>
                      <span className="text-[10px] font-bold text-leaf bg-leaf/10 px-2 py-0.5 uppercase tracking-wider">
                        {evt.status}
                      </span>
                    </div>
                    <h3 className="font-serif text-[15px] sm:text-xl font-bold text-navy-900 leading-snug">
                      {evt.title}
                    </h3>
                    <p className="text-xs text-navy-900/70 mt-1">{evt.description}</p>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-navy-900/60 mt-2">
                      <span className="flex items-center gap-1">
                        <Clock size={14} className="text-sky" /> {evt.time}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin size={14} className="text-sky" /> {evt.location}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-4 lg:pt-0 border-t lg:border-t-0 border-navy-100 justify-end">
                  <button
                    type="button"
                    onClick={() => setShowScheduleModal(true)}
                    className="esj-btn-hover h-9 inline-flex items-center whitespace-nowrap px-4 text-xs font-bold text-navy-900 bg-cream border border-navy-100 uppercase tracking-wider transition"
                  >
                    Ver Programa
                  </button>
                  <button
                    type="button"
                    onClick={() => abrirInscricao(evt.title, evt.tipo)}
                    className="esj-btn-hover h-9 inline-flex items-center whitespace-nowrap px-4 text-xs font-bold text-white bg-crimson uppercase tracking-wider transition shadow-sm"
                  >
                    Inscrever-se
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Memória Institucional e Galeria de Edições Anteriores - Perfectly aligned with mx-auto max-w-7xl px-4 */}
      <section className="bg-white border-t border-navy-100 py-14 md:py-20">
        <div className="mx-auto max-w-7xl px-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mb-10">
            <div className="lg:col-span-8">
              <p className="text-xs font-bold text-sky uppercase tracking-widest mb-1">
                MEMÓRIA INSTITUCIONAL
              </p>
              <h2 className="font-serif text-[clamp(12px,4vw,24px)] md:text-3xl font-bold text-navy-900">
                Edições Anteriores e Galeria de Momentos
              </h2>
              <p className="text-navy-900/65 text-xs sm:text-sm mt-1">
                Registo fotográfico e indicadores científicos das edições anteriores das Conferências, Semana da Comunicação e Colóquios da ESJ
              </p>
            </div>

            {/* Seletor de Edições Anteriores */}
            <div className="lg:col-span-4 bg-cream p-4 border border-navy-100 rounded-sm">
              <span className="block text-xs font-bold text-navy-900 uppercase mb-2">
                Histórico de Edições
              </span>
              <div className="flex gap-2 mb-3">
                {DEFAULT_EVENTS_DATA.pastEditions.map((item) => (
                  <button
                    key={item.year}
                    type="button"
                    onClick={() => setSelectedYear(item.year)}
                    className={`esj-tab ${selectedYear === item.year ? "esj-tab-activo " : ""}flex-1 h-9 text-xs font-bold transition ${selectedYear === item.year
                        ? "bg-navy-900 text-white shadow-sm"
                        : "bg-white text-navy-900 border border-navy-100 hover:bg-navy-50"
                      }`}
                  >
                    {item.year}
                  </button>
                ))}
              </div>

              {DEFAULT_EVENTS_DATA.pastEditions
                .filter((p) => p.year === selectedYear)
                .map((p) => (
                  <div key={p.year} className="space-y-2 text-xs">
                    <p className="font-medium text-navy-900 italic">"{p.theme}"</p>
                    <div className="flex justify-between pt-2 border-t border-navy-100 text-navy-900/70">
                      <span>
                        Participantes: <strong>{p.attendees}</strong>
                      </span>
                      <span>
                        Artigos: <strong>{p.papers}</strong>
                      </span>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* Galeria de Fotos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {DEFAULT_EVENTS_DATA.gallery.map((img, idx) => (
              <div
                key={idx}
                className="group relative rounded-sm overflow-hidden border border-navy-100 bg-navy-900 aspect-video sm:aspect-square"
              >
                <img
                  src={img.url}
                  alt={img.caption}
                  className="w-full h-full object-cover group-hover:scale-110 transition duration-500 opacity-90 group-hover:opacity-100"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-navy-900 via-navy-900/20 to-transparent opacity-80 group-hover:opacity-90 transition" />
                <div className="absolute bottom-0 left-0 right-0 p-3">
                  <p className="text-xs text-white font-medium line-clamp-2">{img.caption}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-10 text-center">
            <Link
              href="/eventos/arquivo"
              className="esj-btn-move esj-btn-outline-navy inline-flex items-center border bg-transparent text-xs font-bold tracking-widest uppercase px-6 py-3"
            >
              Ver Arquivo Completo de Eventos
            </Link>
          </div>
        </div>
      </section>

      {/* Modal de Inscrição */}
      {eventoInscricao && (
        <div className="fixed inset-0 bg-navy-900/50 z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white max-w-md w-full overflow-hidden border border-navy-100">
            <div className="bg-navy-900 text-white p-5 relative">
              <button
                type="button"
                onClick={() => setEventoInscricao(null)}
                className="absolute top-4 right-4 text-white/70 hover:text-white"
              >
                <X size={20} />
              </button>
              <h3 className="font-serif text-lg font-bold">Inscrição na Conferência / Evento</h3>
              <p className="text-xs text-white/70 mt-0.5">
                Preencha os seus dados para garantir a sua vaga e certificado
              </p>
            </div>

            {registerSuccess ? (
              <div className="p-8 text-center space-y-3">
                <div className="w-16 h-16 bg-leaf/10 text-leaf rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle2 size={36} />
                </div>
                <h4 className="font-serif text-lg font-bold text-navy-900">
                  Inscrição Submetida com Sucesso!
                </h4>
                <p className="text-xs text-navy-900/70">
                  {emailEnviado ? "Enviámos uma mensagem de confirmação para o seu e-mail" : "A sua inscrição ficou registada"}
                </p>
              </div>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="p-6 space-y-4">
                <div>
                  <label className="block text-[11px] font-bold text-navy-900 uppercase mb-1">
                    Nome Completo *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Ana Maria Silva"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="esj-field"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-navy-900 uppercase mb-1">
                    E-mail Profissional / Académico *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="ana.silva@esj.ac.mz"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="esj-field"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-navy-900 uppercase mb-1">
                      Contacto *
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="+258 84 000 0000"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="esj-field"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-navy-900 uppercase mb-1">
                      Categoria
                    </label>
                    <Select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className="esj-field bg-white"
                    >
                      <option>Estudante ESJ</option>
                      <option>Docente / Investigador</option>
                      <option>Profissional dos Media</option>
                      <option>Público Geral</option>
                    </Select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-navy-900 uppercase mb-1">
                    Modalidade de Participação
                  </label>
                  <div className="flex gap-4 pt-1">
                    {["Presencial", "Online (Webinar)"].map((mod) => (
                      <label
                        key={mod}
                        className="flex items-center gap-2 text-xs font-medium text-navy-900 cursor-pointer"
                      >
                        <input
                          type="radio"
                          name="modality"
                          checked={formData.modality === mod}
                          onChange={() => setFormData({ ...formData, modality: mod })}
                          className="text-sky focus:ring-sky"
                        />
                        {mod}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="pt-2">
                  {erroInscricao && (
                    <p role="alert" className="mb-2 text-xs font-semibold text-crimson">
                      {erroInscricao}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={aEnviar}
                    className="esj-btn-hover w-full bg-crimson text-white font-bold py-3 text-xs tracking-widest uppercase transition shadow-md"
                  >
                    {aEnviar ? "A enviar…" : "Confirmar Inscrição"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal de Programa Completo */}
      {showScheduleModal && (
        <div className="fixed inset-0 bg-navy-900/50 z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden border border-navy-100">
            <div className="bg-navy-900 text-white p-5 flex justify-between items-center shrink-0">
              <div>
                <h3 className="font-serif text-lg font-bold">Programa Completo do Evento</h3>
                <p className="text-xs text-white/70">Cronograma oficial de palestras e mesas-redondas</p>
              </div>
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="text-white/70 hover:text-white p-1"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 divide-y divide-navy-100">
              {DEFAULT_EVENTS_DATA.schedule.map((slot, idx) => (
                <div key={idx} className="pt-4 first:pt-0 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4">
                  <span className="text-xs font-bold text-sky shrink-0 sm:w-28">
                    {slot.time}
                  </span>
                  <div>
                    <h4 className="font-serif font-bold text-navy-900 text-sm">{slot.title}</h4>
                    <p className="text-xs text-navy-900/70 mt-1 leading-relaxed">{slot.detail}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 bg-cream border-t border-navy-100 text-right shrink-0">
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="px-5 py-2 text-xs font-bold text-navy-900 bg-white border border-navy-100 uppercase hover:bg-navy-50"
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
