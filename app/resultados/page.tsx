import { Suspense } from "react";
import BannerInterior from "@/components/BannerInterior";
import ResultadosLista from "@/components/ResultadosLista";

export const metadata = {
  title: "Resultados de Admissão | ESJ",
  description:
    "Resultados dos exames de admissão da Escola Superior de Jornalismo, por curso e regime.",
};

// Sem "force-dynamic": esta página não lê dados (é só a lista de cursos,
// ResultadosLista é client-side) — pode ficar estática, sem custo nenhum.

export default function ResultadosPage() {
  return (
    <main className="bg-cream min-h-[70vh]">
      <BannerInterior
        kicker="ADMISSÕES"
        title="Resultados de Admissão"
        description="Filtre o nível e o regime na barra lateral e abra a pauta do curso. A média final é (Português × 50%) + (História × 50%)"
      />
      <Suspense
        fallback={null}
      >
        <ResultadosLista />
      </Suspense>
    </main>
  );
}
