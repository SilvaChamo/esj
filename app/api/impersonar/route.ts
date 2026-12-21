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

/** Cookies da sessão do super admin, copiados tal e qual para o «Voltar» não precisar de falar com o Supabase */
const COPIA = "esj-c-";
const LISTA = "esj-super-lista";
const nomeSessao = (nome: string) => nome.startsWith("sb-");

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
  const copiadas = cookies().getAll().filter((c) => nomeSessao(c.name));
  // Não envia correio nenhum: só gera o código, que se usa já aqui
  const { data: link, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: conta.email });
  if (error) return erro(error.message, 400);
  const { error: falhou } = await supabase.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: link.properties.verification_type as EmailOtpType });
  if (falhou) return erro(falhou.message, 400);

  const jar = cookies();
  jar.set(GUARDADA, JSON.stringify({ access_token: atual.session.access_token, refresh_token: atual.session.refresh_token }), { ...opcoes, httpOnly: true });
  jar.set(A_VER, conta.email, opcoes);
  jar.set(LISTA, JSON.stringify(copiadas.map((c) => c.name)), { ...opcoes, httpOnly: true });
  copiadas.forEach((c) => jar.set(COPIA + c.name, c.value, { ...opcoes, httpOnly: true }));
  console.log(`[impersonar] ${eu.user!.email} entrou como ${conta.email}`);
  const papel = conta.app_metadata?.esj_role;
  // O servidor desenha já a barra e a secção certas (Direcção abre nas pautas), sem passar pelo painel inicial
  const tipo = conta.app_metadata?.esj_dp === true ? "dp" : conta.app_metadata?.esj_area;
  if (papel === "administrador" && (tipo === "dp" || tipo === "direccao" || tipo === "secretaria")) jar.set("esj-secao", tipo, { path: "/", sameSite: "lax", secure: opcoes.secure, maxAge: 30 });
  return NextResponse.json({ destino: papel === "administrador" ? "/gestao" : papel === "docente" ? "/docencia/partilhar" : "/estudantes" });
}

/** Repõe a sessão do super admin e diz para onde ir */
async function voltar(): Promise<string> {
  const jar = cookies();
  const guardada = jar.get(GUARDADA)?.value;
  const supabase = sessao();
  // Caminho rápido: repõe os cookies do super admin sem nenhum pedido ao Supabase
  try {
    const lista: string[] = JSON.parse(jar.get(LISTA)?.value || "null");
    if (Array.isArray(lista) && lista.length && lista.every((n) => typeof n === "string" && nomeSessao(n) && jar.get(COPIA + n))) {
      const valores = lista.map((n) => [n, jar.get(COPIA + n)!.value] as const);
      jar.getAll().forEach((c) => (nomeSessao(c.name) || c.name.startsWith(COPIA)) && jar.delete(c.name));
      valores.forEach(([n, v]) => jar.set(n, v, { path: "/", sameSite: "lax", secure: opcoes.secure, maxAge: 60 * 60 * 24 * 400 }));
      jar.delete(GUARDADA);
      jar.delete(A_VER);
      jar.delete(LISTA);
      jar.delete("esj-secao");
      return "/gestao";
    }
  } catch {
    // cópia inválida: segue pelo caminho lento
  }
  jar.delete(GUARDADA);
  jar.delete(A_VER);
  jar.delete("esj-secao");
  let voltou = false;
  if (guardada) {
    try {
      // Troca logo a sessão da conta vista pela do super admin (um só pedido, sem esperar por terminar a outra)
      const { data, error } = await supabase.auth.setSession(JSON.parse(guardada));
      voltou = !error && eDono(data.user);
    } catch {
      voltou = false;
    }
  }
  // «local»: nunca terminar as sessões que a pessoa tenha nos aparelhos dela
  if (!voltou) await supabase.auth.signOut({ scope: "local" });
  return voltou ? "/gestao" : "/entrar";
}

/** Botão «Voltar»: um só pedido que repõe a sessão e já salta para o painel */
export async function GET(request: Request) {
  return NextResponse.redirect(new URL(await voltar(), request.url));
}

export async function DELETE() {
  return NextResponse.json({ destino: await voltar() });
}
