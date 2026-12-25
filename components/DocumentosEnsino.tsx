"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MINUTAS_ELECTRONICAS } from "@/lib/minutas";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, FileText, X } from "lucide-react";
import BannerInterior from "@/components/BannerInterior";
import LeitorDocumento from "@/components/LeitorDocumento";
import { eWordUrl } from "@/components/DocumentoLeitor";
import { DOC_SECOES, secaoPorId, type DocLink } from "@/lib/ensino-docs";

function nomeDescarga(label: string, url: string) {
  const ext = url.split("?")[0].split(".").pop()?.toLowerCase() || "pdf";
  const base = label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return `${base || "documento"}.${ext}`;
}

/** PDFs externos passam pelo proxy (CORS / hotlink) para abrir no popup. */
function srcDocumento(href: string) {
  if (/^https?:\/\//i.test(href)) {
    return `/api/documento?url=${encodeURIComponent(href)}`;
  }
  return href;
}

function srcLeitura(href: string) {
  const base = srcDocumento(href);
  if (base.includes("#")) return base;
  return `${base}#navpanes=0&pagemode=none`;
}

export default function DocumentosEnsino() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const secao = secaoPorId(searchParams.get("sec"));
  const [ler, setLer] = useState<DocLink | null>(null);
  const [publicados, setPublicados] = useState<{ id: number; tipo: string; titulo: string }[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  // «anuncios» e «comunicados» são as secções que se enchem com o que a Direcção publicou
  const tipo = secao.id === "anuncios" ? "anuncio" : secao.id === "comunicados" ? "comunicado" : null;
  const items: DocLink[] = tipo
    ? (publicados ?? []).filter((d) => d.tipo === tipo).map((d) => ({ label: d.titulo, href: `/api/documentos-direccao/${d.id}.pdf` }))
    : secao.items;

  useEffect(() => {
    fetch("/api/documentos-direccao?publicos")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then((j) => setPublicados(j.documentos ?? []))
      .catch(() => setFalhou(true));
  }, []);

  const escolher = (id: string) => {
    router.push(`/documentos?sec=${id}`, { scroll: false });
  };

  const baixar = async (doc: DocLink) => {
    if (!doc.href) return;
    const src = srcDocumento(doc.href);
    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = nomeDescarga(doc.label, doc.href);
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      window.open(doc.href, "_blank");
    }
  };

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 py-6 md:py-8">
        <div className="flex flex-col lg:flex-row gap-5 lg:gap-5">
          <aside className="lg:w-56 shrink-0">
            <nav className="bg-white border border-navy-100 divide-y divide-navy-100">
              {DOC_SECOES.map((s) => {
                const activo = s.id === secao.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => escolher(s.id)}
                    className={`w-full text-left px-4 py-3 text-sm transition-colors ${
                      activo
                        ? "bg-navy-900 text-white font-semibold"
                        : "text-navy-900 hover:bg-cream"
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </nav>
          </aside>

          <div className="flex-1 min-w-0">
            {/* As minutas vão sem título: o filtro ao lado já diz o que é */}
            {secao.id !== "minutas" && (
              <div className="mb-6">
                <h2 className="font-serif font-bold text-lg md:text-xl lg:text-2xl text-navy-900">{secao.label}</h2>
                <p className="mt-1 text-sm text-navy-900/60">{secao.description}</p>
              </div>
            )}

            <ul className="bg-white border border-navy-100 divide-y divide-navy-100">
              {items.length === 0 && <li className="px-5 py-4 text-sm text-navy-900/50">{tipo && !publicados ? (falhou ? "Não foi possível carregar os documentos" : "A carregar…") : "Ainda não há documentos publicados"}</li>}
              {items.map((item) => {
                const minuta = MINUTAS_ELECTRONICAS.find((m) => m.titulo === item.label);
                return (
                <li key={item.href || item.label} className="flex flex-col sm:flex-row sm:items-center">
                  {item.href ? (
                    <button
                      type="button"
                      onClick={() => setLer(item)}
                      className="w-full sm:flex-1 min-w-0 flex items-center gap-4 px-5 py-4 text-sm text-navy-900 hover:bg-cream transition-colors text-left"
                    >
                      <FileText className="w-5 h-5 text-sky shrink-0" />
                      <span className="flex-1 font-medium min-w-0">{item.label}</span>
                      <span className="text-xs text-sky font-semibold shrink-0">Ver</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-4 px-5 py-4 text-sm text-navy-900/50">
                      <FileText className="w-5 h-5 shrink-0" />
                      <span className="flex-1 font-medium min-w-0">{item.label}</span>
                      <span className="text-xs tracking-wide shrink-0">Em breve</span>
                    </div>
                  )}
                  {minuta && (
                    <Link
                      href={`/estudantes?minuta=${minuta.slug}`}
                      prefetch={false}
                      className="shrink-0 whitespace-nowrap pl-14 sm:pl-3 pr-5 pb-4 sm:pb-0 text-xs text-sky font-semibold hover:underline"
                    >
                      Enviar pelo painel
                    </Link>
                  )}
                </li>
                );
              })}
            </ul>

            <p className="mt-6 text-sm text-navy-900/55">
              Precisa de ajuda?{" "}
              <Link href="/#contacto" className="text-sky hover:underline">
                Contacte a Secretaria Académica
              </Link>
            </p>
          </div>
        </div>
      </div>

      {ler?.href && (
        <div className="fixed inset-0 bg-navy-900/50 z-[200] flex items-center justify-center p-4">
          <div className="w-full max-w-5xl h-[85vh] bg-white border border-navy-100 flex flex-col overflow-hidden">
            {eWordUrl(ler.href) ? (
              <LeitorDocumento
                url={ler.href}
                title={ler.label}
                modo="modal"
                onClose={() => setLer(null)}
              />
            ) : (
              <>
                <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-navy-100 shrink-0">
                  <h2 className="text-[15px] font-semibold text-navy-900 truncate min-w-0">
                    {ler.label}
                  </h2>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void baixar(ler)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] text-sky hover:bg-cream"
                    >
                      <Download className="w-4 h-4" />
                      Baixar
                    </button>
                    <button
                      type="button"
                      onClick={() => setLer(null)}
                      className="p-1.5 text-navy-900/60 hover:text-navy-900"
                      aria-label="Fechar"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <div className="relative flex-1 min-h-0 bg-[#d9d9d9]">
                  <iframe
                    src={srcLeitura(ler.href)}
                    title={ler.label}
                    className="absolute inset-0 w-full h-full border-0 bg-white"
                  />
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
