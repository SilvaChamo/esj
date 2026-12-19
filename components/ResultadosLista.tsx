"use client";

import Link from "next/link";
import { Award } from "lucide-react";
import AdmissaoSidebar, { useFiltroAdmissao } from "@/components/AdmissaoSidebar";
import { cursosDoNivel, filtroQuery, REGIME_LABEL } from "@/lib/admissao";

export default function ResultadosLista() {
  const { filtro } = useFiltroAdmissao();
  const cursos = cursosDoNivel(filtro.nivel);
  const query = filtroQuery(filtro);

  return (
    <section className="mx-auto max-w-7xl px-4 py-6 md:py-8">
      <div className="grid lg:grid-cols-[280px_minmax(0,1fr)] gap-5 items-start">
        <AdmissaoSidebar inscricoesHref />
        <div className="min-w-0">
          <div className="grid sm:grid-cols-2 gap-5">
            {cursos.map((curso) => (
              <Link
                key={curso.slug}
                href={`/resultados/${curso.slug}?${query}`}
                className="esj-card-move bg-white border border-navy-100 p-6 hover:border-sky flex flex-col"
              >
                <Award size={20} className="text-sky" />
                <h2 className="font-serif text-[clamp(14px,3.9vw,18px)] font-bold text-navy-900 mt-3">
                  {curso.nome}
                </h2>
                <p className="mt-2 text-sm text-navy-900/65 leading-relaxed">
                  {curso.titulo} — {REGIME_LABEL[filtro.regime]}
                </p>
                <span className="mt-4 inline-flex items-center text-sm text-sky">
                  Ver pauta de resultados →
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
