import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase-env";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { eSuperAdmin, rotuloAutorConta } from "@/lib/gestao-auth";
import { ANO_LECTIVO } from "@/lib/admissao";

export const dynamic = "force-dynamic";

/**
 * Aprova (ou retira) a pauta final de uma cadeira — só o Director Pedagógico.
 * Enquanto publicado=false, o estudante vê só a frequência em tempo real.
 */
export async function POST(request: Request) {
  const cookieStore = cookies();
  const supabase = createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {},
    },
  });
  const { data: sessao } = await supabase.auth.getUser();
  if (!eSuperAdmin(sessao.user) || sessao.user?.app_metadata?.esj_dp !== true) {
    return NextResponse.json({ error: "Só o Director Pedagógico pode aprovar pautas" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const curso = String(body?.curso || "");
  const cadeiraCodigo = String(body?.cadeiraCodigo || "");
  const regime = body?.regime === "pos-laboral" ? "pos-laboral" : "diurno";
  const tipoPauta = body?.tipoPauta || "frequencia";
  const publicado = body?.publicado !== false;
  const anoLectivo = String(body?.anoLectivo || ANO_LECTIVO);

  if (!curso || !cadeiraCodigo) {
    return NextResponse.json({ error: "Indique o curso e a cadeira." }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  // A pauta só vai para o site público com a assinatura do Director Pedagógico
  if (admin && publicado) {
    const { data: a } = await admin.from("assinaturas").select("user_id").eq("user_id", sessao.user!.id).maybeSingle();
    if (!a) return NextResponse.json({ error: "Carregue primeiro a sua assinatura" }, { status: 400 });
  }
  if (!admin) {
    return NextResponse.json(
      { error: "Chave de serviço do Supabase não configurada no servidor." },
      { status: 503 }
    );
  }

  const { error, count } = await admin
    .from("estudantes_notas")
    .update(
      {
        publicado,
        assinada_em: publicado ? new Date().toISOString() : null,
        assinada_por: publicado && sessao.user ? rotuloAutorConta(sessao.user) : null,
        updated_at: new Date().toISOString(),
      },
      { count: "exact" }
    )
    .eq("curso", curso)
    .eq("cadeira_codigo", cadeiraCodigo)
    .eq("regime", regime)
    .eq("tipo_pauta", tipoPauta)
    .eq("ano_lectivo", anoLectivo);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, actualizados: count ?? 0, publicado });
}
