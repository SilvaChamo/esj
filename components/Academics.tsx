"use client";

import CalendarioPublico from "@/components/CalendarioPublico";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BookOpen,
  FileText,
  Globe,
  GraduationCap,
  HeartHandshake,
  Megaphone,
  Newspaper,
  Plane,
  Scale,
  Users,
  type LucideIcon,
} from "lucide-react";
import { filtroQuery } from "@/lib/admissao";
import {
  CALENDARIO_EVENT,
  DEFAULT_CALENDARIO,
  loadCalendario,
  type Calendario,
} from "@/lib/calendario";
import EntradaHome from "@/components/EntradaHome";

type SectionTab = "calendario" | "cursos" | "internacional" | "minutas";

const SECTION_TABS: { id: SectionTab; label: string }[] = [
  { id: "cursos", label: "Áreas de Formação" },
  { id: "calendario", label: "Calendário Académico" },
  { id: "internacional", label: "Estudantes Internacionais" },
  { id: "minutas", label: "Minutas" },
];

type NivelCurso = "licenciatura" | "pos-graduacao";

const NIVEL_ADMISSAO: Record<NivelCurso, "Licenciatura" | "Pós-Graduação"> = {
  licenciatura: "Licenciatura",
  "pos-graduacao": "Pós-Graduação",
};

const NIVEIS_CURSO: { id: NivelCurso; label: string }[] = [
  { id: "licenciatura", label: "Licenciatura" },
  { id: "pos-graduacao", label: "Pós-Graduação" },
];

const CURSOS: { titulo: string; texto: string; icon: LucideIcon; nivel: NivelCurso }[] = [
  {
    titulo: "Jornalismo",
    texto: "Formação em técnicas e ética do jornalismo, para os media impressos, digitais, rádio e televisão",
    icon: Newspaper,
    nivel: "licenciatura",
  },
  {
    titulo: "Publicidade e Marketing",
    texto: "Estratégia, criação e comunicação de marcas para organizações e mercados",
    icon: Megaphone,
    nivel: "licenciatura",
  },
  {
    titulo: "Relações Públicas",
    texto: "Gestão da comunicação institucional e da relação com os públicos",
    icon: Users,
    nivel: "licenciatura",
  },
  {
    titulo: "Biblioteconomia e Documentação",
    texto: "Organização, gestão e mediação da informação e do conhecimento",
    icon: BookOpen,
    nivel: "licenciatura",
  },
  {
    titulo: "Pós-Graduação",
    texto: "Percursos de especialização e investigação avançada em Ciências da Comunicação",
    icon: GraduationCap,
    nivel: "licenciatura",
  },
  {
    titulo: "Serviços Sociais",
    texto: "Apoio à vida académica dos estudantes: alojamento, alimentação, saúde e apoio social",
    icon: HeartHandshake,
    nivel: "licenciatura",
  },
  {
    titulo: "Pós-Graduação em Jornalismo de Investigação",
    texto: "Apuração avançada, verificação de factos e jornalismo de dados.",
    icon: Newspaper,
    nivel: "pos-graduacao",
  },
  {
    titulo: "Pós-Graduação em Comunicação Estratégica e Marketing",
    texto: "Planeamento de marca, comunicação corporativa e gestão de campanhas.",
    icon: Megaphone,
    nivel: "pos-graduacao",
  },
  {
    titulo: "Pós-Graduação em Gestão da Informação e Documentação",
    texto: "Arquivística, bibliotecas digitais e políticas de informação.",
    icon: BookOpen,
    nivel: "pos-graduacao",
  },
];

export default function Academics() {
  const [tab, setTab] = useState<SectionTab>("cursos");
  const [nivelCurso, setNivelCurso] = useState<NivelCurso>("licenciatura");
  const [cal, setCal] = useState<Calendario>(DEFAULT_CALENDARIO);

  useEffect(() => {
    const load = () => {
      loadCalendario().then(setCal);
    };
    load();
    window.addEventListener(CALENDARIO_EVENT, load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener(CALENDARIO_EVENT, load);
      window.removeEventListener("storage", load);
    };
  }, []);

  useEffect(() => {
    const aplicarHash = () => {
      const hash = window.location.hash;
      if (hash === "#ensino-pos-graduacao") {
        setTab("cursos");
        setNivelCurso("pos-graduacao");
      } else if (hash === "#ensino-licenciatura" || hash === "#ensino") {
        setTab("cursos");
        setNivelCurso("licenciatura");
      } else {
        return;
      }
      requestAnimationFrame(() => {
        document.getElementById("ensino")?.scrollIntoView({ behavior: "smooth" });
      });
    };

    const onNivel = (e: Event) => {
      const nivel = (e as CustomEvent<NivelCurso>).detail;
      if (nivel !== "licenciatura" && nivel !== "pos-graduacao") return;
      setTab("cursos");
      setNivelCurso(nivel);
      requestAnimationFrame(() => {
        document.getElementById("ensino")?.scrollIntoView({ behavior: "smooth" });
      });
    };

    aplicarHash();
    window.addEventListener("hashchange", aplicarHash);
    window.addEventListener("esj:ensino-nivel", onNivel);
    return () => {
      window.removeEventListener("hashchange", aplicarHash);
      window.removeEventListener("esj:ensino-nivel", onNivel);
    };
  }, []);

  return (
    <section id="ensino" className="relative bg-white">
      {tab === "cursos" && (
        // Topo fixo: centrados na secção, saltavam quando a altura dela mudava com o nível
        <div className="hidden lg:flex absolute left-0 top-60 z-20 flex-col">
          {NIVEIS_CURSO.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setNivelCurso(n.id)}
              className={`px-2.5 py-4 text-xs font-bold tracking-wide transition-colors [writing-mode:vertical-rl] rotate-180 ${
                nivelCurso === n.id
                  ? "bg-navy-800 text-white border border-navy-800"
                  : "bg-white text-navy-800 border border-navy-100 hover:border-sky"
              }`}
            >
              {n.label.toUpperCase()}
            </button>
          ))}
        </div>
      )}
      <div className="bg-cream border-b border-navy-100">
        <div className="mx-auto max-w-7xl px-4 flex flex-wrap">
          {SECTION_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`esj-tab ${tab === t.id ? "esj-tab-activo " : ""}relative px-4 py-2.5 text-sm font-bold tracking-wide transition-colors ${
                tab === t.id
                  ? "z-10 -mb-px bg-white text-crimson border-t border-l border-r border-navy-100"
                  : "bg-cream text-navy-900/45 hover:text-navy-900/70"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4">
        <div className={tab === "calendario" ? "pt-16 md:pt-20" : "py-16 md:py-20"}>
        {tab === "internacional" && (
          <EntradaHome>
            <div>
              <p className="flex items-center justify-center gap-3 text-leaf font-bold tracking-widest text-sm mb-3">
                <span className="h-px w-[40px] shrink-0 bg-leaf" aria-hidden />
                ESTUDANTES INTERNACIONAIS
                <span className="h-px w-[40px] shrink-0 bg-leaf" aria-hidden />
              </p>
              <h2 className="text-center font-serif text-2xl sm:text-3xl md:text-4xl font-bold text-navy-900 leading-tight mb-3">
                Estuda na <span className="text-sky">ESJ</span>
              </h2>
              <p className="mx-auto mt-2 max-w-2xl text-center text-navy-900/70 leading-relaxed">
                A ESJ acolhe estudantes de todo o mundo. Descobre os programas de intercâmbio
                e as oportunidades de mobilidade académica disponíveis
              </p>

              <div className="mt-10 grid sm:grid-cols-2 gap-5">
                {/* Card 1 — Estudar Internacionalmente */}
                <div className="bg-cream border border-navy-100 p-8 flex flex-col gap-5">
                  <span className="inline-flex items-center justify-center w-12 h-12 bg-sky/10 text-sky">
                    <Globe size={24} />
                  </span>
                  <div>
                    <h3 className="font-serif text-lg lg:text-xl font-bold text-navy-900">Estudar na ESJ</h3>
                    <p className="mt-3 text-sm text-navy-900/70 leading-relaxed">
                      Estudantes de países lusófonos e de todo o mundo podem candidatar-se às
                      licenciaturas e pós-graduações da ESJ. A escola oferece um ambiente
                      multicultural com apoio à integração académica e social
                    </p>
                    <ul className="mt-4 space-y-2">
                      {[
                        "Licenciaturas em regime laboral e pós-laboral",
                        "Apoio na obtenção de visto de estudante",
                        "Alojamento e serviços sociais disponíveis",
                        "Reconhecimento de graus académicos estrangeiros",
                      ].map((item) => (
                        <li key={item} className="flex items-start gap-2 text-sm text-navy-900/75">
                          <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-sky shrink-0" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Card 2 — Intercâmbio / Mobilidade */}
                <div className="bg-cream border border-navy-100 p-8 flex flex-col gap-5">
                  <span className="inline-flex items-center justify-center w-12 h-12 bg-crimson/10 text-crimson">
                    <Plane size={24} />
                  </span>
                  <div>
                    <h3 className="font-serif text-lg lg:text-xl font-bold text-navy-900">Programas de Intercâmbio</h3>
                    <p className="mt-3 text-sm text-navy-900/70 leading-relaxed">
                      A ESJ mantém protocolos de cooperação com universidades e escolas de
                      comunicação parceiras. Os programas de mobilidade permitem estudar um
                      semestre ou um ano numa instituição estrangeira
                    </p>
                    <ul className="mt-4 space-y-2">
                      {[
                        "Mobilidade em universidades parceiras na África e Europa",
                        "Bolsas e financiamento disponíveis",
                        "Reconhecimento de créditos ECTS",
                        "Apoio da equipa de Relações Internacionais da ESJ",
                      ].map((item) => (
                        <li key={item} className="flex items-start gap-2 text-sm text-navy-900/75">
                          <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-crimson shrink-0" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="mt-10">
                <Link
                  href="/estudantes-internacionais"
                  className="esj-btn-move inline-flex items-center gap-2 bg-navy-800 text-white font-semibold text-xs tracking-wide px-6 py-3.5 transition-colors"
                >
                  <Globe size={15} />
                  CANDIDATURA INTERNACIONAL
                </Link>
              </div>
            </div>
          </EntradaHome>
        )}

        {tab === "calendario" && <CalendarioPublico cal={cal} />}

        {tab === "cursos" && (
          <div>
            <EntradaHome>
            <div className="flex flex-col items-center gap-5 text-center">
              <div>
                <p className="flex items-center justify-center gap-3 text-leaf font-bold tracking-widest text-sm mb-3">
                  <span className="h-px w-[40px] shrink-0 bg-leaf" aria-hidden />
                  ÁREAS DE FORMAÇÃO
                  <span className="h-px w-[40px] shrink-0 bg-leaf" aria-hidden />
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl md:text-4xl font-bold text-navy-900 leading-tight">
                  O que se estuda na <span className="text-sky">ESJ</span>
                </h2>
                <p className="mx-auto mt-5 max-w-2xl text-navy-900 leading-relaxed">
                  Licenciaturas em Maputo e na delegação académica de Manica, com
                  percursos de pós-graduação em Ciências da Comunicação
                </p>
              </div>
              <div className="flex gap-2 shrink-0 lg:hidden">
                {NIVEIS_CURSO.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setNivelCurso(n.id)}
                    className={`px-3 sm:px-4 py-2.5 text-xs whitespace-nowrap font-bold tracking-wide transition-colors ${
                      nivelCurso === n.id
                        ? "bg-navy-800 text-white border border-navy-800"
                        : "bg-white text-navy-800 border border-navy-100 hover:border-sky"
                    }`}
                  >
                    {n.label.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            </EntradaHome>
            <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
              {CURSOS.filter((c) => c.nivel === nivelCurso).map((c, i) => (
                <EntradaHome key={c.titulo} atraso={Math.floor(i / 3) * 0.12}>
                  <div className="bg-cream border border-navy-100 p-6 flex gap-4 h-full">
                    <c.icon size={22} className="shrink-0 mt-0.5 text-sky" />
                    <div>
                      <h3 className="font-serif text-[13px] sm:text-base font-bold text-navy-900">{c.titulo}</h3>
                      <p className="mt-2 text-sm text-navy-900/70 leading-relaxed">{c.texto}</p>
                    </div>
                  </div>
                </EntradaHome>
              ))}
            </div>
            <EntradaHome atraso={0.18}>
            <div className="mt-10">
              <Link
                href={`/inscricao?${filtroQuery({ nivel: NIVEL_ADMISSAO[nivelCurso], regime: "Diurno" })}`}
                className="esj-btn-move inline-flex items-center bg-navy-800 text-white font-semibold text-xs tracking-wide px-6 py-3.5"
              >
                CANDIDATAR-SE
              </Link>
            </div>
            </EntradaHome>
          </div>
        )}

        {tab === "minutas" && (
          <EntradaHome>
            <div>
              <p className="flex items-center justify-center gap-3 text-leaf font-bold tracking-widest text-sm mb-3">
                <span className="h-px w-[40px] shrink-0 bg-leaf" aria-hidden />
                DOCUMENTAÇÃO INSTITUCIONAL
                <span className="h-px w-[40px] shrink-0 bg-leaf" aria-hidden />
              </p>
              <h2 className="text-center font-serif text-2xl sm:text-3xl md:text-4xl font-bold text-navy-900 leading-tight mb-3">
                Minutas e <span className="text-sky">Legislação</span>
              </h2>
              <p className="mx-auto mt-2 max-w-2xl text-center text-navy-900/70 leading-relaxed">
                Acede aos documentos oficiais da ESJ — minutas das reuniões dos órgãos
                colegiais e legislação aplicável ao ensino superior em Moçambique
              </p>

              <div className="mt-10 grid sm:grid-cols-2 gap-5">
                {/* Card Minutas */}
                <div className="bg-cream border border-navy-100 p-8 flex flex-col gap-5 h-full">
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center justify-center w-12 h-12 bg-sky/10 text-sky shrink-0">
                      <FileText size={24} />
                    </span>
                    <h3 className="font-serif text-lg lg:text-xl font-bold text-navy-900">Minutas</h3>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm text-navy-900/70 leading-relaxed">
                      Consulta as minutas das reuniões do Conselho Científico, Conselho
                      Pedagógico e demais órgãos colegiais da Escola Superior de Jornalismo.
                      Documentos disponíveis para todos os membros da comunidade académica
                    </p>
                  </div>
                  <div className="pt-2">
                    <Link
                      href="/minutas"
                      className="esj-btn-move inline-flex items-center gap-2 bg-navy-800 text-white font-semibold text-xs tracking-wide px-5 py-3 transition-colors"
                    >
                      <FileText size={14} />
                      VER MINUTAS
                    </Link>
                  </div>
                </div>

                {/* Card Legislação */}
                <div className="bg-cream border border-navy-100 p-8 flex flex-col gap-5 h-full">
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center justify-center w-12 h-12 bg-crimson/10 text-crimson shrink-0">
                      <Scale size={24} />
                    </span>
                    <h3 className="font-serif text-lg lg:text-xl font-bold text-navy-900">Legislação</h3>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm text-navy-900/70 leading-relaxed">
                      Enquadramento legal que rege o funcionamento da ESJ e do ensino
                      superior em Moçambique — diplomas, decretos, regulamentos e estatutos
                      em vigor
                    </p>
                  </div>
                  <div className="pt-2">
                    <Link
                      href="/regulamentos"
                      className="esj-btn-move inline-flex items-center gap-2 bg-crimson text-white font-semibold text-xs tracking-wide px-5 py-3 transition-colors"
                    >
                      <Scale size={14} />
                      VER LEGISLAÇÃO
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </EntradaHome>
        )}
        </div>
      </div>

    </section>
  );
}
