import "server-only";
import { unstable_cache } from "next/cache";
import { loadProfiles } from "@/lib/social";
import { REDES_ORIGEM, type RedesDoSite } from "@/lib/redes-origem";

/** Redes do cabeçalho e do rodapé: as do painel (Redes sociais); sem endereço guardado, as de origem */
export const loadRedesDoSite = unstable_cache(
  async (): Promise<RedesDoSite> => {
    try {
      const p = await loadProfiles();
      return { youtube: p.youtube || REDES_ORIGEM.youtube, facebook: p.facebook || REDES_ORIGEM.facebook, instagram: p.instagram };
    } catch {
      return REDES_ORIGEM;
    }
  },
  ["social-links"],
  { tags: ["social"], revalidate: 3600 },
);
