import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { eSuperAdmin } from "@/lib/gestao-auth";

export const dynamic = "force-dynamic";

/** Relatório de acções: só o administrador (Direcção e Secretaria ficam de fora) */
export async function GET() {
  const sessao = createServerSupabase();
  const user = sessao ? (await sessao.auth.getUser()).data.user : null;
  const meta = user?.app_metadata;
  if (!eSuperAdmin(user) || meta?.esj_area || meta?.esj_dp) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "Indisponível de momento" }, { status: 503 });
  // shortcut: só as 1000 mais recentes; paginar quando for preciso ver mais atrás
  const { data, error } = await admin.from("registo_accoes").select("id, quando, conta, operacao, tabela, registo, alteracoes, transaccao").order("id", { ascending: false }).limit(1000);
  if (error) return NextResponse.json({ error: "O registo de acções ainda não foi criado na base de dados" }, { status: 503 });
  return NextResponse.json({ linhas: data });
}
