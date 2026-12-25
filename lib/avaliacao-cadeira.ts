// Tipo de avaliação escolhido pelo docente em cada cadeira: vale mesmo antes de haver notas
import type { SupabaseClient } from "@supabase/supabase-js";
import { ANO_LECTIVO } from "@/lib/admissao";
import type { ModeloAvaliacao } from "@/lib/media-frequencia";

export const prefixoAvaliacao = (curso: string, regime: string) => `avaliacao:${ANO_LECTIVO}:${curso}:${regime === "pos-laboral" ? "pos-laboral" : "diurno"}:`;

export function gravarAvaliacao(admin: SupabaseClient<any, any, any>, curso: string, regime: string, cadeira: string, avaliacao: ModeloAvaliacao) {
  return admin.from("definicoes").upsert({ chave: prefixoAvaliacao(curso, regime) + cadeira, valor: avaliacao, updated_at: new Date().toISOString() }, { onConflict: "chave" });
}

/** Do lado do navegador: { código da cadeira: tipo } */
export async function lerAvaliacoes(curso: string, regime: string): Promise<Record<string, ModeloAvaliacao>> {
  const r = await fetch(`/api/avaliacao-cadeira?${new URLSearchParams({ curso, regime })}`, { cache: "no-store" }).catch(() => null);
  return r?.ok ? r.json() : {};
}
