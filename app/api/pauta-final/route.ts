import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { deLinha } from "@/lib/notas";

export const dynamic = "force-dynamic";

const recusa = (error: string, status: number) => NextResponse.json({ error }, { status });

/**
 * Pauta final de um curso/regime, só para estudantes dessa turma. No
 * pós-laboral, quem a secretaria marcou como não regularizado não vê a pauta.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const curso = String(body?.curso || "");
  const regime = String(body?.regime || "");
  if (!curso || !regime) return recusa("Indique o curso e o regime", 400);

  const sessao = createServerSupabase();
  const user = sessao ? (await sessao.auth.getUser()).data.user : null;
  if (!user) return recusa("Entre no portal para ver a pauta", 401);
  // Só app_metadata: user_metadata pode ser alterado pelo próprio utilizador.
  const numero = String(user.app_metadata?.esj_numero_estudante || "").trim().toUpperCase();
  if (!numero) {
    const pedido = await getSupabaseAdmin()?.from("pedidos_turma").select("estado").eq("user_id", user.id).maybeSingle();
    return recusa(
      pedido?.data?.estado === "pendente"
        ? "O seu pedido aguarda a aprovação da secretaria"
        : "A sua conta ainda não está ligada a um número de estudante. Contacte a Secretaria Académica",
      403
    );
  }

  const admin = getSupabaseAdmin();
  if (!admin) return recusa("As pautas estão temporariamente indisponíveis.", 503);
  const falha = () => recusa("As pautas estão temporariamente indisponíveis.", 503);

  const turma = await admin
    .from("turma_estudantes")
    .select("numero_estudante")
    .eq("numero_estudante", numero)
    .eq("curso", curso)
    .eq("regime", regime)
    .limit(1);
  if (turma.error) return falha();
  if (!turma.data.length) return recusa("Só pode ver a pauta do seu curso e regime", 403);

  if (regime === "pos-laboral") {
    const situacao = await admin
      .from("situacao_estudante")
      .select("regularizado")
      .eq("numero_estudante", numero)
      .maybeSingle();
    if (situacao.error) return falha();
    if (situacao.data && !situacao.data.regularizado) {
      return recusa(
        "Não pode ver a pauta porque tem mensalidades do curso pós-laboral por pagar. Regularize a situação na Secretaria Académica",
        403
      );
    }
  }

  const { data, error } = await admin
    .from("estudantes_notas")
    .select("*")
    .eq("curso", curso)
    .eq("regime", regime)
    .eq("publicado", true)
    .order("cadeira_nome", { ascending: true })
    .order("nome_estudante", { ascending: true });
  if (error) return falha();
  return NextResponse.json({ linhas: data.map(deLinha) });
}
