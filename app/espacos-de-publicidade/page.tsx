import BannerInterior from '@/components/BannerInterior';
import PageProtection from '@/components/PageProtection';
import AdSpacesPopup from '@/components/gestao/newsletter/AdSpacesPopup';
import { loadAds } from '@/lib/newsletter-ads';

export const metadata = { title: 'Espaços de publicidade | ESJ', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function PublicidadePage() {
  const { prices } = await loadAds();
  return (
    <main className="bg-cream min-h-[70vh]">
      <BannerInterior kicker="PUBLICIDADE" title="Espaços de publicidade" description="Onde a sua marca pode aparecer na newsletter da ESJ, com a medida e o custo de cada espaço" secao="Publicidade" />
      <PageProtection message="Conteúdo protegido. Volte a esta janela para ver os espaços de publicidade" />
      <div className="mx-auto w-full max-w-[760px] px-4 py-6 md:py-8">
        <AdSpacesPopup prices={prices} />
      </div>
    </main>
  );
}
