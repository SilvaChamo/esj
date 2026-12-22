// Histórico de propinas por semestre: uma entrada por estudante em `esj.definicoes` (só a chave de serviço lhe chega)
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase-env";
import { eSuperAdmin } from "@/lib/gestao-auth";
import { gravar, ler } from "@/lib/newsletter-armazem";

export const dynamic = "force-dynamic";

async function sessao() {
  const cookieStore = cookies();
  const supabase = createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} },
  });
  return (await supabase.auth.getUser()).data.user;
}

async function secretaria() {
  const user = await sessao();
  return user && eSuperAdmin(user) ? user : null;
}

const erro = (error: string, status: number) => NextResponse.json({ error }, { status });
const chave = (numero: string) => (/^[A-Z0-9/-]{3,30}$/i.test(numero) ? `propinas:${numero.toUpperCase()}` : null);

/** Sem «numero», o estudante lê o seu (o número vem da conta, que só o servidor escreve); com «numero», só a secretaria. */
export async function GET(request: Request) {
  const user = await sessao();
  const pedido = new URL(request.url).searchParams.get("numero");
  if (!user || (pedido !== null && !eSuperAdmin(user))) return erro("Sem permissão", 403);
  const proprio = String(user.app_metadata?.esj_numero_estudante || "");
  if (pedido === null && !proprio) return NextResponse.json({ registos: [] });
  const k = chave(pedido ?? proprio);
  if (!k) return erro("Número de estudante inválido", 400);
  try {
    return NextResponse.json({ registos: (await ler<{ registos: unknown[] }>(k))?.registos ?? [] });
  } catch (e: any) {
    return erro(e.message, 400);
  }
}

export async function PUT(request: Request) {
  const user = await secretaria();
  if (!user) return erro("Sem permissão", 403);
  const body = await request.json().catch(() => null);
  const k = chave(String(body?.numero || ""));
  if (!k || !Array.isArray(body?.registos) || body.registos.length > 20) return erro("Pedido inválido", 400);
  const registos = body.registos.map((r: any) => ({
    ano: Number(r?.ano),
    semestre: Number(r?.semestre),
    estado: r?.estado === "pago" || r?.estado === "falta" ? r.estado : "",
    valor: String(r?.valor || "").slice(0, 20),
    recibo: String(r?.recibo || "").slice(0, 60),
    data: /^\d{4}-\d{2}-\d{2}$/.test(r?.data) ? r.data : "",
  }));
  if (registos.some((r: any) => !(r.ano >= 1 && r.ano <= 6) || !(r.semestre === 1 || r.semestre === 2))) return erro("Ano ou semestre inválido", 400);
  try {
    await gravar(k, { registos, actualizadoPor: user.email });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return erro(e.message, 400);
  }
}
