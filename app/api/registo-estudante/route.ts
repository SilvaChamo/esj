import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase-env";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

const CURSOS_VALIDOS = [
  "jornalismo",
  "publicidade-e-marketing",
  "relacoes-publicas",
  "biblioteconomia-e-documentacao",
];
const REGIMES_VALIDOS = ["diurno", "pos-laboral"];

/**
 * Auto-registo de estudante: fica um pedido em «pedidos_turma». O número só é
 * ligado à conta (app_metadata) quando a administração aprova, em
 * /api/pedidos-estudante. Sem isso, um número inventado ou o de um colega
 * dava acesso à pauta.
 */
export async function POST(request: Request) {
  const cookieStore = cookies();
  const supabase = createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {
        /* rota só de leitura de sessão — não define cookies novos */
      },
    },
  });
  const { data: sessao } = await supabase.auth.getUser();
  const user = sessao.user;
  if (!user) {
    return NextResponse.json({ error: "Sessão não encontrada" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const numeroEstudante = String(body?.numeroEstudante || "").trim().toUpperCase();
  const nome = String(body?.nome || "").trim();
  const curso = String(body?.curso || "");
  const regime = String(body?.regime || "");
  const ano = Number(body?.ano) || 1;

  // Já aprovado: nada a mudar por este caminho.
  if (user.app_metadata?.esj_numero_estudante) {
    return NextResponse.json({ estado: "aprovado" });
  }
  if (!numeroEstudante || !nome) {
    return NextResponse.json({ error: "Indique o número de estudante e o nome" }, { status: 400 });
  }
  if (!CURSOS_VALIDOS.includes(curso) || !REGIMES_VALIDOS.includes(regime) || !Number.isInteger(ano)) {
    return NextResponse.json({ error: "Curso, regime ou ano inválido" }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: "Chave de serviço do Supabase não configurada no servidor" },
      { status: 503 }
    );
  }

  const anterior = await admin.from("pedidos_turma").select("estado").eq("user_id", user.id).maybeSingle();
  if (anterior.error) return NextResponse.json({ error: anterior.error.message }, { status: 400 });
  if (anterior.data?.estado === "recusado") return NextResponse.json({ estado: "recusado" });

  const { error } = await admin.from("pedidos_turma").upsert(
    { user_id: user.id, email: user.email, numero_estudante: numeroEstudante, nome, curso, regime, ano },
    { onConflict: "user_id" }
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ estado: "pendente" });
}
