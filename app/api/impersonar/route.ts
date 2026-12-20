import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase-env";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { eContaEsj } from "@/lib/contas-esj";
import { eDono } from "@/lib/gestao-auth";

export const dynamic = "force-dynamic";

/** Sessão do super admin, guardada enquanto está como outra conta */
const GUARDADA = "esj-super";
/** E-mail da conta em uso, para a barra «Voltar» (legível no navegador) */
const A_VER = "esj-a-ver";
const opcoes = { path: "/", sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 12 };

const erro = (texto: string, status: number) => NextResponse.json({ error: texto }, { status });

function sessao() {
  const jar = cookies();
  return createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (lista) => lista.forEach(({ name, value, options }) => jar.set(name, value, options)),
    },
  });
}

/** Entrar como outra conta da ESJ (só o super admin) */
export async function POST(request: Request) {
  // JSON obriga o navegador a confirmar a origem: outro site não consegue pedir isto
  if (!request.headers.get("content-type")?.includes("application/json")) return erro("Pedido inválido", 400);
  const supabase = sessao();
  const { data: eu } = await supabase.auth.getUser();
  if (!eDono(eu.user)) return erro("Sem permissão", 403);
  const admin = getSupabaseAdmin();
  if (!admin) return erro("Chave de serviço em falta no servidor", 503);

  const id = String((await request.json().catch(() => null))?.id || "");
  const { data: alvo } = id ? await admin.auth.admin.getUserById(id) : { data: { user: null } };
  const conta = alvo.user;
  // Contas de outros sites (sem papel da ESJ) ficam de fora
  if (!conta?.email || !eContaEsj(conta) || eDono(conta) || conta.id === eu.user!.id) return erro("Não é possível entrar nesta conta", 400);
  if (!conta.email_confirmed_at) return erro("Esta conta ainda não confirmou o correio", 400);

  const { data: atual } = await supabase.auth.getSession();
  if (!atual.session) return erro("Sessão em falta, entre de novo", 401);
  // Não envia correio nenhum: só gera o código, que se usa já aqui
  const { data: link, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: conta.email });
  if (error) return erro(error.message, 400);
  const { error: falhou } = await supabase.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: link.properties.verification_type as EmailOtpType });
  if (falhou) return erro(falhou.message, 400);

  const jar = cookies();
  jar.set(GUARDADA, JSON.stringify({ access_token: atual.session.access_token, refresh_token: atual.session.refresh_token }), { ...opcoes, httpOnly: true });
  jar.set(A_VER, conta.email, opcoes);
  console.log(`[impersonar] ${eu.user!.email} entrou como ${conta.email}`);
  const papel = conta.app_metadata?.esj_role;
  return NextResponse.json({ destino: papel === "administrador" ? "/gestao" : papel === "docente" ? "/docencia/partilhar" : "/estudantes" });
}

/** Voltar à conta do super admin */
export async function DELETE() {
  const jar = cookies();
  const guardada = jar.get(GUARDADA)?.value;
  const supabase = sessao();
  // «local»: nunca terminar as sessões que a pessoa tenha nos aparelhos dela
  await supabase.auth.signOut({ scope: "local" });
  jar.delete(GUARDADA);
  jar.delete(A_VER);
  let voltou = false;
  if (guardada) {
    try {
      const { data, error } = await supabase.auth.setSession(JSON.parse(guardada));
      voltou = !error && eDono(data.user);
    } catch {
      voltou = false;
    }
    if (!voltou) await supabase.auth.signOut({ scope: "local" });
  }
  return NextResponse.json({ destino: voltou ? "/gestao" : "/entrar" });
}
