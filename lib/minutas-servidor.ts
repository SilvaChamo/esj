import type { getSupabaseAdmin } from "@/lib/supabase-admin";
import { juntarMinutas, type LinhaMinuta } from "@/lib/minutas";

/** A lista actual de minutas; se a tabela falhar, ficam as de origem. */
export async function lerMinutas(admin: NonNullable<ReturnType<typeof getSupabaseAdmin>>) {
  const { data } = await admin.from("minutas_modelos").select("*").order("updated_at");
  return juntarMinutas((data ?? []) as LinhaMinuta[]);
}
