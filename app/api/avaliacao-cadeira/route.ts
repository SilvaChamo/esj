import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { eSuperAdmin } from "@/lib/gestao-auth";
import { eContaDaEsj } from "@/lib/contas-esj";
import { eModelo } from "@/lib/media-frequencia";
import { gravarAvaliacao, prefixoAvaliacao } from "@/lib/avaliacao-cadeira";

export const dynamic = "force-dynamic";

const erro = (error: string, status: number) => NextResponse.json({ error }, { status });

async function sessao() {
  const user = (await createServerSupabase()?.auth.getUser())?.data.user;
  return { user: user && eContaDaEsj(user) ? user : null, admin: getSupabaseAdmin() };
}

export async function GET(request: Request) {
  const { user, admin } = await sessao();
  if (!user) return erro("Sessão expirada. Inicie sessão novamente.", 401);
  if (!admin) return erro("Chave de serviço em falta no servidor", 503);
  const q = new URL(request.url).searchParams;
  const prefixo = prefixoAvaliacao((q.get("curso") || "").replace(/[^a-z-]/g, ""), q.get("regime") || "");
  const { data, error } = await admin.from("definicoes").select("chave, valor").like("chave", `${prefixo}%`);
  if (error) return erro(error.message, 400);
  return NextResponse.json(Object.fromEntries((data ?? []).map((d) => [String(d.chave).slice(prefixo.length), d.valor])));
}

export async function POST(request: Request) {
  const { user, admin } = await sessao();
  if (!user) return erro("Sessão expirada. Inicie sessão novamente.", 401);
  if (!admin) return erro("Chave de serviço em falta no servidor", 503);
  const b = await request.json().catch(() => null);
  const curso = String(b?.curso || "");
  const cadeira = String(b?.cadeiraCodigo || "");
  if (!curso || !cadeira || !eModelo(b?.avaliacao)) return erro("Pedido inválido", 400);
  if (!eSuperAdmin(user)) {
    const { data } = await admin.from("docencia_cadeiras").select("id").eq("docente_id", user.id).eq("curso", curso).eq("cadeira_codigo", cadeira).limit(1).maybeSingle();
    if (!data) return erro("Esta cadeira não lhe está atribuída.", 403);
  }
  const { error } = await gravarAvaliacao(admin, curso, String(b?.regime || ""), cadeira, b.avaliacao);
  return error ? erro(error.message, 400) : NextResponse.json({ ok: true });
}
