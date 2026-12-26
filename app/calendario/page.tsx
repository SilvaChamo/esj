import { Suspense } from "react";
import Link from "next/link";
import BannerInterior from "@/components/BannerInterior";
import CalendarioAnual from "@/components/CalendarioAnual";

export const metadata = {
  title: "Calendário Académico | ESJ",
  description: "Datas do ano lectivo da Escola Superior de Jornalismo.",
};

export default function CalendarioPage() {
  return (
    <main className="bg-cream min-h-[70vh]">
      <BannerInterior
        kicker="ENSINO"
        title="Calendário Académico"
        description="As datas oficiais e definitivas são as do edital de admissão"
        actions={
          <Link
            href="/edital"
            className="esj-btn-hover bg-leaf text-white font-semibold text-xs tracking-wide px-6 py-2 transition-colors"
          >
            VER EDITAL
          </Link>
        }
      />
      <div className="mx-auto max-w-7xl px-4 py-6 md:py-8">
        {/* useSearchParams precisa deste limite para a compilação */}
        <Suspense>
          <CalendarioAnual />
        </Suspense>
      </div>
    </main>
  );
}
