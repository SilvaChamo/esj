import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { eSuperAdmin } from "@/lib/gestao-auth";
import { lerMinutas } from "@/lib/minutas-servidor";
import { COMUNS, type Campo } from "@/lib/minutas";

export const dynamic = "force-dynamic";

const erro = (mensagem: string, status: number) => NextResponse.json({ error: mensagem }, { status });

async function quem() {
  const sessao = createServerSupabase();
  const user = sessao ? (await sessao.auth.getUser()).data.user : null;
  return { user, admin: getSupabaseAdmin() };
}

export async function GET() {
  const { user, admin } = await quem();
  if (!user) return erro("Entre na sua conta", 401);
  if (!admin) return erro("Chave de serviço não configurada no servidor", 503);
  return NextResponse.json({ minutas: await lerMinutas(admin) });
}

/** Criar (sem «slug») ou alterar uma minuta. */
export async function PUT(request: Request) {
  const { user, admin } = await quem();
  if (!user || !eSuperAdmin(user)) return erro("Sem permissão", 403);
  if (!admin) return erro("Chave de serviço não configurada no servidor", 503);

  const body = await request.json().catch(() => null);
  const texto = (v: unknown) => String(v ?? "").trim().slice(0, 200);
  const titulo = texto(body?.titulo);
  const destinatario = texto(body?.destinatario);
  if (!titulo || !destinatario) return erro("Indique o título e a quem é dirigida", 400);

  const usados = new Set(COMUNS.map((c) => c.nome).concat("numero", "nome", "anexo", "tipo", "id"));
  const rotulos = new Set(COMUNS.map((c) => c.rotulo));
  const campos: Campo[] = [];
  for (const c of Array.isArray(body?.campos) ? body.campos.slice(0, 30) : []) {
    const rotulo = texto(c?.rotulo);
    if (!rotulo) continue;
    // O rótulo é a chave com que a resposta fica gravada: não pode repetir
    if (rotulos.has(rotulo)) return erro(`O campo «${rotulo}» está repetido`, 400);
    rotulos.add(rotulo);
    const tipo = ["date", "number", "texto", "select"].includes(c.tipo) ? (c.tipo as Campo["tipo"]) : undefined;
    let nome = /^[a-zA-Z0-9]{1,40}$/.test(c.nome ?? "") ? String(c.nome) : "";
    for (let i = 1; !nome || usados.has(nome); i++) nome = `c${i}`;
    usados.add(nome);
    const opcoes = tipo === "select" && Array.isArray(c.opcoes) ? c.opcoes.map(texto).filter(Boolean) : undefined;
    if (tipo === "select" && !opcoes?.length) return erro(`Indique as opções de «${rotulo}»`, 400);
    campos.push({ nome, rotulo, tipo, opcoes });
  }

  const slug = texto(body?.slug) || `m-${crypto.randomUUID().slice(0, 8)}`;
  const { error } = await admin.from("minutas_modelos").upsert({
    slug,
    titulo,
    destinatario,
    campos,
    anexo: texto(body?.anexo) || null,
    sem_numero: Boolean(body?.semNumero),
    updated_at: new Date().toISOString(),
  });
  if (error) return erro(error.message, 400);
  return NextResponse.json({ ok: true, slug });
}
