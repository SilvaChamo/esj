import Link from "next/link";
import { Download } from "lucide-react";
import EditalPdfViewer from "@/components/EditalPdfViewer";
import BannerInterior from "@/components/BannerInterior";
import { loadEdital, nomeDescargaEdital, rotuloDescargaEdital, tipoFicheiroEdital } from "@/lib/editais";

export const metadata = {
  title: "Edital de Admissão 2026 | ESJ",
  description:
    "Consulte o edital de admissão da Escola Superior de Jornalismo e faça a pré-inscrição para o ano lectivo 2026.",
};

export const revalidate = 60;

export default async function EditalPage() {
  const edital = await loadEdital();

  return (
    <main className="bg-cream min-h-[70vh]">
      <BannerInterior
        kicker="ADMISSÕES — ANO LECTIVO 2026"
        title="Edital de Admissão"
        description="Leia o documento completo antes de se inscrever. Os exames de admissão cobrem Português e História para os cursos de licenciatura da ESJ"
        busca={false}
        actions={
          <Link
            href="/inscricoes"
            className="esj-btn-move esj-btn-banner-pos esj-btn-barra bg-crimson text-white font-semibold text-xs tracking-wide px-6 py-2"
          >
            INSCREVA-SE
          </Link>
        }
      />

      <section className="mx-auto max-w-7xl px-4 py-6 md:py-8">
        <div className="relative">
          <EditalPdfViewer src={edital.file_url} title={edital.title} />
          {/* O formato «ficheiro» já traz o seu próprio botão dentro do visor */}
          {tipoFicheiroEdital(edital.file_url) !== "ficheiro" && (
            <a
              href={edital.file_url}
              download={nomeDescargaEdital(edital.file_url, edital.title)}
              className="esj-btn-hover absolute right-3 top-3 z-10 inline-flex h-8 items-center justify-center gap-2 bg-navy-800 text-white font-semibold text-xs tracking-wide px-5 whitespace-nowrap transition-colors max-sm:w-8 max-sm:px-0"
            >
              <Download size={15} />
              <span className="max-sm:sr-only">{rotuloDescargaEdital(edital.file_url)}</span>
            </a>
          )}
        </div>
      </section>
    </main>
  );
}
