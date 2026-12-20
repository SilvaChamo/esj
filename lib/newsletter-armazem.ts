// Estado da newsletter em `esj.definicoes` (só a chave de serviço lhe chega)
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export function db() {
  const cliente = getSupabaseAdmin();
  if (!cliente) throw new Error("Base de dados sem chaves");
  return cliente;
}

// Um erro de leitura sobe: ler «vazio» às cegas repetia envios e apagava a agenda ao guardar
export async function ler<T>(chave: string): Promise<T | null> {
  const { data, error } = await db().from("definicoes").select("valor").eq("chave", chave).maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.valor as T) ?? null;
}

export async function gravar(chave: string, valor: unknown) {
  const { error } = await db().from("definicoes").upsert({ chave, valor, updated_at: new Date().toISOString() }, { onConflict: "chave" });
  if (error) throw new Error(error.message);
}
