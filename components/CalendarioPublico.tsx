"use client";

import Link from "next/link";
import { Award, CalendarDays, ClipboardList, PenLine, type LucideIcon } from "lucide-react";
import EntradaHome from "@/components/EntradaHome";
import type { Calendario } from "@/lib/calendario";

export const contarPalavras = (texto: string) => (texto.trim() ? texto.trim().split(/\s+/).length : 0);

/** A secção pública «Calendário Académico»; com `editar`, os textos mudam-se no próprio cartão (painel) */
export default function CalendarioPublico({
  cal,
  editar,
}: {
  cal: Calendario;
  editar?: (chave: keyof Calendario, valor: string) => void;
}) {
  const DATAS: {
    chave: keyof Calendario;
    titulo: string;
    texto: string;
    icon: LucideIcon;
    numero: number;
    link?: { href: string; label: string };
    dataCalendario: string;
  }[] = [
    {
      chave: "inscricoes",
      titulo: "Inscrições",
      texto: cal.inscricoes,
      icon: ClipboardList,
      numero: 1,
      link: { href: "/inscricao", label: "Inscrever-se" },
      dataCalendario: "2026-01-05",
    },
    {
      chave: "exames",
      titulo: "Exames de admissão",
      texto: cal.exames,
      icon: PenLine,
      numero: 2,
      dataCalendario: "2026-02-09",
    },
    {
      chave: "resultados",
      titulo: "Publicação de resultados",
      texto: cal.resultados,
      icon: Award,
      numero: 3,
      link: { href: "/resultados", label: "Ver resultados" },
      dataCalendario: "2026-02-09",
    },
    {
      chave: "inicioAno",
      titulo: "Início do ano lectivo",
      texto: cal.inicioAno,
      icon: CalendarDays,
      numero: 4,
      dataCalendario: "2026-03-02",
    },
  ];

  return (
          <div
            onClickCapture={(e) => {
              // No painel as ligações mostram-se, mas não saem da edição
              if (editar && (e.target as HTMLElement).closest("a")) e.preventDefault();
            }}
          >
            <EntradaHome>
              <div className="text-center">
                <p className={`flex items-center justify-center text-leaf font-bold tracking-widest mb-3 ${editar ? "whitespace-nowrap gap-2 sm:gap-3 text-xs sm:text-sm" : "gap-3 text-sm"}`}>
                  <span className={`h-px shrink-0 bg-leaf ${editar ? "w-[16px] sm:w-[40px]" : "w-[40px]"}`} aria-hidden />
                  CALENDÁRIO ACADÉMICO
                  <span className={`h-px shrink-0 bg-leaf ${editar ? "w-[16px] sm:w-[40px]" : "w-[40px]"}`} aria-hidden />
                </p>
                <h2 className={`font-serif md:text-4xl font-bold text-navy-900 leading-tight ${editar ? "text-2xl sm:text-3xl" : "text-3xl"}`}>
                  Datas do ano <span className="text-sky">lectivo</span>
                </h2>
                <p className={`mx-auto mt-5 max-w-2xl text-navy-900 leading-relaxed ${editar ? "text-[clamp(13px,3.73vw,14px)] sm:text-base" : ""}`}>
                  Início do ano lectivo, inscrições, exames de admissão e publicação de
                  resultados — as datas oficiais e definitivas são as do{" "}
                  <Link href="/edital" className="text-sky hover:underline">
                    edital de admissão
                  </Link>
                </p>
              </div>
            </EntradaHome>

            <div className={`relative ${editar ? "mt-6 sm:mt-14" : "mt-14"}`}>
              <div
                aria-hidden
                className={`absolute left-4 sm:left-1/2 top-2 bottom-2 w-px bg-sky-300 sm:-translate-x-1/2 ${editar ? "hidden sm:block" : ""}`}
              />
              {/* No painel os cartões ficam aos pares na mesma linha, sem números nem botões */}
              <div className={editar ? "grid gap-y-3 sm:gap-y-10 sm:grid-cols-2 sm:gap-x-20" : "space-y-10"}>
                {DATAS.map((d, i) => {
                  const isRight = i % 2 === 1;
                  return (
                    <EntradaHome key={d.titulo} atraso={i * 0.12} className={editar ? "h-full" : ""}>
                      <div className={`relative ${editar ? "h-full" : "pl-12 sm:pl-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:items-center"}`}>
                        <span
                          className={`${editar ? (isRight ? "hidden" : "hidden sm:flex sm:left-[calc(100%+2.5rem)]") : "sm:left-1/2"} absolute left-4 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 flex h-14 w-14 items-center justify-center rounded-full bg-white border-2 border-sky-300`}
                        >
                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-800 text-white text-sm font-bold">
                            {!editar && d.numero}
                          </span>
                        </span>
                        <div
                          className={`relative overflow-hidden bg-cream flex ${
                            editar ? "h-full p-3 gap-3 sm:p-6 sm:gap-4" : "p-6 gap-4"
                          } ${
                            editar ? "" : isRight ? "sm:row-start-1 sm:col-start-2" : "sm:row-start-1 sm:col-start-1"
                          }`}
                        >
                          {/* Semi-círculo + linha vermelha só nos cards da esquerda (à direita do card, virado ao centro) */}
                          {!isRight && (
                            <span
                              aria-hidden
                              className="hidden sm:block absolute top-1/2 -right-3 z-[5] -translate-y-1/2"
                            >
                              <span className="flex items-center">
                                <span className="h-px w-4 bg-crimson" />
                                <span className="h-6 w-3 rounded-r-full border-2 border-l-0 border-crimson bg-white" />
                              </span>
                            </span>
                          )}
                          <span
                            aria-hidden
                            className="pointer-events-none select-none absolute -right-2 -top-6 font-serif font-bold text-navy-900/[0.06] text-[7rem] leading-none"
                          >
                            {d.numero}
                          </span>
                          <d.icon size={22} className="relative shrink-0 mt-0.5 text-sky" />
                          <div className="relative min-w-0 flex-1">
                            <h3 className={`font-serif font-bold text-navy-900 ${editar ? "text-[clamp(14px,4.8vw,18px)] whitespace-nowrap sm:text-lg sm:whitespace-normal" : "text-lg"}`}>{d.titulo}</h3>
                            {editar ? (
                              <label className="mt-1.5 block -ml-[34px] sm:ml-0">
                                <textarea
                                  aria-label={d.titulo}
                                  rows={7}
                                  className="block max-sm:[field-sizing:content] sm:h-28 sm:min-h-[7rem] w-full resize-y border border-navy-100 bg-white p-2 text-[clamp(13px,3.73vw,14px)] sm:text-sm leading-relaxed text-navy-900 outline-none focus:border-sky"
                                  value={d.texto}
                                  onChange={(e) => editar(d.chave, e.target.value)}
                                />
                                <span className="mt-1 block text-xs text-navy-900/55">{contarPalavras(d.texto)}/30 palavras</span>
                              </label>
                            ) : (
                              <p className="mt-1.5 text-sm text-navy-900/70 leading-relaxed">{d.texto.replace(/\.\s*$/, "")}</p>
                            )}
                            {d.link && (
                              <Link
                                href={d.link.href}
                                className={`mt-3 inline-block text-sky hover:underline ${editar ? "-ml-[34px] sm:ml-0 text-[clamp(13px,3.73vw,14px)] sm:text-sm" : "text-sm"}`}
                              >
                                {d.link.label} →
                              </Link>
                            )}
                          </div>
                        </div>
                        {!editar && (
                        <div
                          className={`mt-4 sm:mt-0 flex sm:row-start-1 ${
                            isRight ? "sm:col-start-1 sm:justify-end" : "sm:col-start-2 sm:justify-start"
                          }`}
                        >
                          <div className="w-full sm:w-auto border-t border-navy-100/80 bg-navy-50/60 px-4 py-3 sm:border sm:border-navy-100/70">
                            <Link
                              href={`/calendario?dia=${d.dataCalendario}`}
                              className="esj-btn-move inline-flex items-center gap-2 bg-navy-800 text-white font-semibold text-xs tracking-wide px-5 py-3"
                            >
                              <CalendarDays size={14} />
                              Ver no calendário
                            </Link>
                          </div>
                        </div>
                        )}
                      </div>
                    </EntradaHome>
                  );
                })}
              </div>
            </div>

            {!editar && (
            <EntradaHome atraso={0.48}>
              <div className="mt-16 mb-0 border-t border-navy-100/80 bg-navy-50/60 w-screen relative left-1/2 -translate-x-1/2">
                <div className="mx-auto max-w-7xl px-4 py-8 sm:py-9 flex flex-wrap gap-3 justify-center">
                  <Link
                    href="/edital"
                    className="esj-btn-move esj-btn-move-right inline-flex items-center bg-white border border-navy-100 text-navy-800 font-semibold text-xs tracking-wide px-6 py-3.5"
                  >
                    VER EDITAL DE ADMISSÃO
                  </Link>
                  <Link
                    href="/inscricoes"
                    className="esj-btn-move inline-flex items-center bg-white border border-navy-100 text-navy-800 font-semibold text-xs tracking-wide px-6 py-3.5"
                  >
                    ESTADO DAS INSCRIÇÕES
                  </Link>
                </div>
              </div>
            </EntradaHome>
            )}
          </div>
  );
}
