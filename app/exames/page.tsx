import BannerInterior from "@/components/BannerInterior";
import PautaExames, { type LugarExame } from "@/components/PautaExames";
import { ANO_INSCRICOES } from "@/lib/admissao";
import { getSupabaseCached } from "@/lib/supabase";
import { CACHE_PAUTA, ETIQUETA_PAUTA } from "@/lib/pauta-cache";

export const metadata = {
  title: "Pauta de Exames | ESJ",
  description: "Escola, júri e sala onde cada candidato realiza o exame de admissão à ESJ",
};

export const revalidate = 604800;

export default async function ExamesPage() {
  const supabase = getSupabaseCached(CACHE_PAUTA, ETIQUETA_PAUTA);
  // shortcut: o Supabase devolve até 1000 linhas; paginar se houver mais candidatos.
  const { data } = supabase
    ? await supabase
        .from("exame_salas")
        .select("protocolo, nome, curso, regime, escola, juri, sala")
        .eq("ano_lectivo", ANO_INSCRICOES)
        .order("nome", { ascending: true })
    : { data: null };

  return (
    <main className="bg-cream min-h-[70vh]">
      <BannerInterior
        kicker={`ADMISSÕES — ANO LECTIVO ${ANO_INSCRICOES}`}
        title="Pauta de Exames"
        description="Procure o seu nome para saber a escola, o júri e a sala onde realiza o exame de admissão"
      />
      <PautaExames lugares={(data ?? []) as LugarExame[]} />
    </main>
  );
}
