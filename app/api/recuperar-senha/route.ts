// Recuperação de senha: a ligação é criada aqui e o correio vai pelo Brevo, como no registo
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { enviarUmEmail, siteEsj } from "@/lib/email";
import { eContaDaEsj } from "@/lib/contas-esj";
import { demasiados } from "@/lib/limite-pedidos";

export const dynamic = "force-dynamic";

const erro = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.includes("application/json")) return erro("Pedido inválido", 400);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "?";
  if (demasiados(`senha:${ip}`)) return erro("Demasiados pedidos. Tente mais tarde.", 429);

  const b = await request.json().catch(() => null);
  const email = String(b?.email || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return erro("Indique um correio válido.", 400);

  const admin = getSupabaseAdmin();
  if (!admin) return erro("Chave de serviço em falta no servidor", 503);

  // A resposta é igual haja ou não conta, para não revelar quem está registado
  const { data } = await admin.auth.admin.generateLink({ type: "recovery", email });
  if (!eContaDaEsj(data?.user)) return NextResponse.json({ ok: true });

  const ligacao = `${siteEsj(request)}/redefinir-senha?token_hash=${data.properties!.hashed_token}`;
  try {
    await enviarUmEmail(
      email,
      "Nova palavra-passe na ESJ",
      `<p>Olá,</p><p>Para escolher uma nova palavra-passe na Escola Superior de Jornalismo:</p><p><a href="${ligacao}">Escolher nova palavra-passe</a></p><p>Se não fez este pedido, ignore esta mensagem</p>`,
    );
  } catch (e) {
    console.error("Correio de recuperação não enviado", e);
  }
  return NextResponse.json({ ok: true });
}
