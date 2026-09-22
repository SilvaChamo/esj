import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { eSuperAdmin } from "@/lib/gestao-auth";

async function utilizadorGestao() {
  const supabase = createServerSupabase();
  if (!supabase) return { supabase: null, user: null };
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

export async function POST(req: NextRequest) {
  const { supabase, user } = await utilizadorGestao();
  if (!supabase || !user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (!eSuperAdmin(user)) {
    return NextResponse.json(
      { error: "Não autorizado. Apenas super-admins podem editar planos analíticos." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const { curso, cadeiraCodigo, planoAnalitico } = body;

    if (!curso || !cadeiraCodigo || planoAnalitico === undefined) {
      return NextResponse.json(
        { error: "Campos obrigatórios: curso, cadeiraCodigo, planoAnalitico" },
        { status: 400 }
      );
    }

    // Atualizar o plano analítico na tabela docencia_cadeiras
    const { error } = await supabase
      .from("docencia_cadeiras")
      .update({ plano_analitico_url: planoAnalitico || null })
      .eq("curso", curso)
      .eq("cadeira_codigo", cadeiraCodigo);

    if (error) {
      console.error("Erro ao atualizar plano analítico:", error);
      return NextResponse.json(
        { error: "Erro ao atualizar plano analítico no banco de dados." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Erro na API de plano analítico:", err);
    return NextResponse.json(
      { error: "Erro interno do servidor." },
      { status: 500 }
    );
  }
}
