import { Suspense } from "react";
import BannerInterior from "@/components/BannerInterior";
import SearchResults from "@/components/SearchResults";

export const metadata = {
  title: "Pesquisa | ESJ",
};

export default function BuscaPage() {
  return (
    <main className="bg-cream min-h-[70vh]">
      <BannerInterior kicker="PESQUISA" title="Resultados da busca" />
      <Suspense
        fallback={null}
      >
        <SearchResults />
      </Suspense>
    </main>
  );
}
