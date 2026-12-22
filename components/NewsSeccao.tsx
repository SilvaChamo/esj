"use client";

import Link from "next/link";
import { useState } from "react";
import VideoPlaylist from "@/components/VideoPlaylist";
import GaleriaHomeTab from "@/components/GaleriaHomeTab";
import EnsinoHistoria from "@/components/EnsinoHistoria";
import { FotoACarregar } from "@/components/Carregando";
import EntradaHome from "@/components/EntradaHome";
import type { Noticia } from "@/lib/noticias";
import type { VideoItem } from "@/lib/videos";

type Tab = "noticias" | "videos" | "eventos" | "galeria";

export default function NewsSeccao({
  noticias,
  videos,
}: {
  noticias: Noticia[];
  videos: VideoItem[];
}) {
  const [tab, setTab] = useState<Tab>("noticias");

  const tabs: { id: Tab; label: string }[] = [
    { id: "noticias", label: "Notícias" },
    { id: "videos", label: "Vídeos" },
    { id: "eventos", label: "Eventos" },
    { id: "galeria", label: "Galeria" },
  ];

  return (
    <section id="noticias" className="bg-white scroll-mt-24">
      <div className="border-t border-navy-100">
        <div className="mx-auto max-w-7xl px-4 flex justify-end">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`esj-tab ${tab === t.id ? "esj-tab-activo " : ""}relative -mt-px px-6 py-2.5 text-sm font-bold tracking-wide transition-colors ${
                tab === t.id
                  ? "z-10 bg-cream text-navy-900 border-l border-r border-b border-navy-100"
                  : "bg-white text-navy-900/60 hover:text-navy-900 border-t border-navy-100"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-16 md:py-20">
        {tab === "noticias" && (
          <>
            <EntradaHome>
              <div className="flex items-end justify-between gap-5 flex-wrap mb-10">
                <h2 className="font-serif text-2xl sm:text-3xl md:text-4xl font-bold text-navy-900 leading-tight">
                  Publicações
                </h2>
                <Link
                  href="/noticias"
                  className="esj-btn-move esj-btn-outline-navy inline-flex items-center border bg-transparent text-sm font-semibold px-4 py-2"
                >
                  Ver repositorio de publicações →
                </Link>
              </div>
            </EntradaHome>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {noticias.map((item, i) => (
                <EntradaHome key={item.slug} atraso={i * 0.05}>
                  <Link
                    href={`/noticias/${item.slug}`}
                    className="esj-card-move group bg-cream border border-navy-100 hover:border-crimson flex flex-col h-full"
                  >
                    <div className="relative overflow-hidden h-44">
                      <FotoACarregar
                        src={item.image}
                        alt={item.title}
                        fill
                        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="eager"
                        texto="A carregar a imagem da notícia…"
                      />
                    </div>
                    <div className="p-3 flex-1 flex flex-col">
                      {item.categorias?.[0] && <p className="text-xs sm:text-[10px] font-bold text-sky uppercase tracking-wide">{item.categorias[0]}</p>}
                      <h3 className="mt-1 font-serif font-bold text-navy-900 text-sm leading-snug line-clamp-2 group-hover:text-crimson transition-colors">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs sm:text-[11px] leading-relaxed text-navy-900/65 line-clamp-2">{item.excerpt?.replace(/\.\s*$/, "")}</p>
                      <p className="mt-auto pt-3 text-xs sm:text-[11px] text-navy-900/55">
                        <span className="block border-t border-navy-100 pt-2">{item.date}</span>
                      </p>
                    </div>
                  </Link>
                </EntradaHome>
              ))}
            </div>
          </>
        )}

        {tab === "videos" && (
          <>
            <EntradaHome>
              <div className="flex items-end justify-between gap-5 flex-wrap mb-10">
                <h2 className="font-serif text-2xl sm:text-3xl md:text-4xl font-bold text-navy-900 leading-tight">
                  Vídeo
                </h2>
                <Link
                  href="/videos"
                  className="esj-btn-move esj-btn-outline-navy inline-flex items-center border bg-transparent text-sm font-semibold px-4 py-2"
                >
                  Ver mais vídeos →
                </Link>
              </div>
            </EntradaHome>
            <EntradaHome atraso={0.08}>
              <VideoPlaylist videos={videos} />
            </EntradaHome>
          </>
        )}

        {tab === "eventos" && (
          <>
            <EntradaHome>
              <div className="flex justify-end mb-10">
                <Link
                  href="/eventos"
                  className="esj-btn-move esj-btn-outline-navy inline-flex items-center border bg-transparent text-sm font-semibold px-4 py-2"
                >
                  Ver página de eventos →
                </Link>
              </div>
            </EntradaHome>
            <EnsinoHistoria embedded />
          </>
        )}

        {tab === "galeria" && <GaleriaHomeTab />}
      </div>
    </section>
  );
}
