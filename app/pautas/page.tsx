import { Suspense } from "react";
import BannerInterior from "@/components/BannerInterior";
import PautasLista from "@/components/PautasLista";

export const metadata = {
  title: "Pautas Finais | ESJ",
  description:
    "Pautas finais das cadeiras da Escola Superior de Jornalismo, por curso e regime.",
};

export default function PautasPage() {
  return (
    <main className="bg-cream min-h-[70vh]">
      <BannerInterior
        kicker="REGISTO ACADÉMICO"
        title="Pautas Finais"
        description="Filtre o regime na barra lateral e abra a pauta do curso"
      />
      <Suspense
        fallback={null}
      >
        <PautasLista />
      </Suspense>
    </main>
  );
}
