import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { createServerSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Quem lecciona cada cadeira, para todos os painéis. Só o nome: o estudante não vê correios. */
export async function GET() {
  const sessao = createServerSupabase();
  const user = sessao ? (await sessao.auth.getUser()).data.user : null;
  if (!user) return NextResponse.json({ error: "Entre no portal" }, { status: 401 });
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "Indisponível de momento" }, { status: 503 });
  const { data, error } = await admin.from("docencia_cadeiras").select("docente_id, curso, cadeira_codigo, cadeira_nome");
  if (error) return NextResponse.json({ error: "Indisponível de momento" }, { status: 503 });

  const ids = Array.from(new Set(data.map((l) => l.docente_id as string)));
  const nomes = new Map(
    await Promise.all(
      ids.map(async (id) => [id, String((await admin.auth.admin.getUserById(id)).data.user?.user_metadata?.full_name || "")] as const)
    )
  );
  return NextResponse.json({
    atribuicoes: data
      .filter((l) => nomes.get(l.docente_id))
      .map((l) => ({ curso: l.curso, codigo: l.cadeira_codigo, nome: l.cadeira_nome, docente: nomes.get(l.docente_id) })),
  });
}
