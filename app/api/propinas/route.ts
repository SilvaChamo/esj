// Histórico de propinas por semestre: uma entrada por estudante em `esj.definicoes` (só a chave de serviço lhe chega)
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase-env";
import { eSuperAdmin } from "@/lib/gestao-auth";
import { gravar, ler } from "@/lib/newsletter-armazem";

export const dynamic = "force-dynamic";

async function secretaria() {
  const cookieStore = cookies();
  const supabase = createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} },
  });
  const { data } = await supabase.auth.getUser();
  return data.user && eSuperAdmin(data.user) ? data.user : null;
}

const erro = (error: string, status: number) => NextResponse.json({ error }, { status });
const chave = (numero: string) => (/^[A-Z0-9/-]{3,30}$/i.test(numero) ? `propinas:${numero.toUpperCase()}` : null);

export async function GET(request: Request) {
  if (!(await secretaria())) return erro("Sem permissão", 403);
  const k = chave(new URL(request.url).searchParams.get("numero") || "");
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
