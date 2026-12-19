import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { ETIQUETA_PAUTA } from "@/lib/pauta-cache";
import { createServerClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase-env";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { eSuperAdmin } from "@/lib/gestao-auth";

export const dynamic = "force-dynamic";

/** Atribuir escola, júri e sala às candidaturas seleccionadas — só super-admin. */
export async function POST(request: Request) {
  const cookieStore = cookies();
  const supabase = createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll() {},
    },
  });
  const { data: sessao } = await supabase.auth.getUser();
  if (!eSuperAdmin(sessao.user)) {
    return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
  }
  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: "Chave de serviço do Supabase não configurada no servidor." },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const protocolos = Array.isArray(body?.protocolos) ? body.protocolos.map(String).filter(Boolean) : [];
  const escola = String(body?.escola || "").trim();
  const juri = String(body?.juri || "").trim();
  const sala = String(body?.sala || "").trim();
  if (!protocolos.length || !escola || !juri || !sala) {
    return NextResponse.json({ error: "Indique as candidaturas, a escola, o júri e a sala." }, { status: 400 });
  }

  const { data: candidatos, error: erroLeitura } = await admin
    .from("inscricoes")
    .select("protocolo, ano_lectivo, nome, curso, turno")
    .in("protocolo", protocolos);
  if (erroLeitura) return NextResponse.json({ error: erroLeitura.message }, { status: 400 });

  const { error } = await admin.from("exame_salas").upsert(
    (candidatos ?? []).map((c) => ({
      protocolo: c.protocolo,
      ano_lectivo: c.ano_lectivo,
      nome: c.nome,
      curso: c.curso,
      regime: c.turno,
      escola,
      juri,
      sala,
      updated_at: new Date().toISOString(),
    }))
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  revalidateTag(ETIQUETA_PAUTA);
  return NextResponse.json({ ok: true, atribuidos: candidatos?.length ?? 0 });
}
