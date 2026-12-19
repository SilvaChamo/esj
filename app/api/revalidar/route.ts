import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { createServerClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase-env";
import { eDocente, eSuperAdmin } from "@/lib/gestao-auth";
import { ETIQUETA_PAUTA } from "@/lib/pauta-cache";

export const dynamic = "force-dynamic";

/** Limpa a cache das pautas públicas depois de o painel gravar directamente no Supabase */
export async function POST() {
  const cookieStore = cookies();
  const supabase = createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: { getAll: () => cookieStore.getAll(), setAll() {} },
  });
  const { data } = await supabase.auth.getUser();
  if (!eDocente(data.user) && !eSuperAdmin(data.user)) {
    return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
  }
  revalidateTag(ETIQUETA_PAUTA);
  return NextResponse.json({ ok: true });
}
