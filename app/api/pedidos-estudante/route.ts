import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createServerSupabase } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { eSuperAdmin } from "@/lib/gestao-auth";
import { eContaEsj } from "@/lib/contas-esj";

export const dynamic = "force-dynamic";

const erro = (mensagem: string, status: number) => NextResponse.json({ error: mensagem }, { status });

/** Cliente com a chave de serviço, só para administradores. */
async function adminAutorizado() {
  const sessao = createServerSupabase();
  const user = sessao ? (await sessao.auth.getUser()).data.user : null;
  if (!user || !eSuperAdmin(user)) return null;
  return getSupabaseAdmin();
}

const numeroDe = (u: User) => String(u.app_metadata?.esj_numero_estudante || "").toUpperCase();

/** Lista os pedidos, já cruzados com a turma e com as contas existentes. */
export async function GET() {
  const admin = await adminAutorizado();
  if (!admin) return erro("Sem permissão", 403);

  const { data: pedidos, error } = await admin
    .from("pedidos_turma")
    .select("*")
    .order("estado")
    .order("criado_em");
  if (error) return erro(error.message, 400);
  if (!pedidos.length) return NextResponse.json({ pedidos: [] });

  const turma = await admin
    .from("turma_estudantes")
    .select("numero_estudante, nome, curso, regime")
    .in("numero_estudante", pedidos.map((p) => p.numero_estudante));
  if (turma.error) return erro(turma.error.message, 400);
  const contas = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (contas.error) return erro(contas.error.message, 400);
  const ocupados = new Set(contas.data.users.filter((u) => eContaEsj(u)).map(numeroDe));

  const simples = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/\s+/).sort().join(" ");
  return NextResponse.json({
    pedidos: pedidos.map((p) => {
      const linhas = turma.data.filter((t) => t.numero_estudante === p.numero_estudante);
      return {
        userId: p.user_id,
        email: p.email,
        numeroEstudante: p.numero_estudante,
        nome: p.nome,
        curso: p.curso,
        regime: p.regime,
        ano: p.ano,
        estado: p.estado,
        naTurma: linhas.length > 0,
        coincide: linhas.some((t) => t.curso === p.curso && t.regime === p.regime && simples(t.nome) === simples(p.nome)),
        ocupado: ocupados.has(p.numero_estudante),
      };
    }),
  });
}

/** { userId, acao: "aprovar" | "recusar", visto: os dados que a administração viu } */
export async function POST(request: Request) {
  const admin = await adminAutorizado();
  if (!admin) return erro("Sem permissão", 403);

  const body = await request.json().catch(() => null);
  const userId = String(body?.userId || "");
  const acao = String(body?.acao || "");
  if (!userId || !["aprovar", "recusar"].includes(acao)) return erro("Pedido inválido", 400);

  if (acao === "recusar") {
    const { error } = await admin.from("pedidos_turma").update({ estado: "recusado" }).eq("user_id", userId);
    return error ? erro(error.message, 400) : NextResponse.json({ ok: true });
  }

  const { data: p, error } = await admin.from("pedidos_turma").select("*").eq("user_id", userId).maybeSingle();
  if (error) return erro(error.message, 400);
  if (!p) return erro("Pedido não encontrado", 404);
  // O estudante pode reescrever o pedido: só se aprova o que foi visto.
  if (JSON.stringify(body.visto) !== JSON.stringify([p.numero_estudante, p.nome, p.curso, p.regime, p.ano])) {
    return erro("O pedido mudou entretanto, reveja a lista", 409);
  }

  const contas = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (contas.error) return erro(contas.error.message, 400);
  if (contas.data.users.some((u) => u.id !== userId && eContaEsj(u) && numeroDe(u) === p.numero_estudante)) {
    return erro("Este número de estudante já pertence a outra conta", 409);
  }
  const conta = contas.data.users.find((u) => u.id === userId);
  if (!conta) return erro("Conta não encontrada", 404);

  // Número já na lista da turma: só se liga a conta, a linha não muda.
  const existente = await admin
    .from("turma_estudantes")
    .select("id")
    .eq("numero_estudante", p.numero_estudante)
    .limit(1);
  if (existente.error) return erro(existente.error.message, 400);
  if (!existente.data.length) {
    const { error: erroTurma } = await admin.from("turma_estudantes").insert({
      numero_estudante: p.numero_estudante,
      nome: p.nome,
      curso: p.curso,
      regime: p.regime,
      ano: p.ano,
    });
    if (erroTurma) return erro(erroTurma.message, 400);
  }

  const { error: erroConta } = await admin.auth.admin.updateUserById(userId, {
    app_metadata: {
      ...conta.app_metadata,
      esj_numero_estudante: p.numero_estudante,
      // Nunca rebaixa quem já é da equipa.
      esj_role: conta.app_metadata?.esj_role || "estudante",
    },
  });
  if (erroConta) return erro(erroConta.message, 400);

  await admin.from("pedidos_turma").delete().eq("user_id", userId);
  return NextResponse.json({ ok: true });
}
