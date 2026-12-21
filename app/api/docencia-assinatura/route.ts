import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { eDocente, eSuperAdmin } from "@/lib/gestao-auth";
import { imagensPorRotulo, limparImagens } from "@/lib/assinaturas";

export const dynamic = "force-dynamic";

const IMAGEM = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/;
const falha = (error: string, status: number) => NextResponse.json({ error }, { status });

async function sessao() {
  return (await createServerSupabase()?.auth.getUser())?.data.user ?? null;
}

/** A assinatura do próprio docente; com «nome» (só a administração), a do docente que assina a pauta */
export async function GET(request: Request) {
  const user = await sessao();
  const admin = getSupabaseAdmin();
  if (!user || !admin) return falha("Sem permissão", 403);
  const nome = new URL(request.url).searchParams.get("nome");
  if (nome) {
    if (!eSuperAdmin(user)) return falha("Sem permissão", 403);
    return NextResponse.json({ imagem: (await imagensPorRotulo(admin)).docente.get(nome) ?? null });
  }
  if (!eDocente(user)) return falha("Sem permissão", 403);
  const { data } = await admin.from("assinaturas").select("imagem").eq("user_id", user.id).maybeSingle();
  return NextResponse.json({ imagem: data?.imagem ?? null });
}

/** O docente guarda a sua assinatura (imagem pequena) */
export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.includes("application/json")) return falha("Pedido inválido", 400);
  const user = await sessao();
  const admin = getSupabaseAdmin();
  if (!user || !eDocente(user) || !admin) return falha("Sem permissão", 403);
  const imagem = String((await request.json().catch(() => null))?.imagem || "");
  if (imagem.length > 140_000 || !IMAGEM.test(imagem)) return falha("Escolha uma imagem PNG ou JPEG", 400);
  const { error } = await admin.from("assinaturas").upsert({ user_id: user.id, imagem });
  if (error) return falha(error.message, 400);
  limparImagens();
  return NextResponse.json({ ok: true });
}
