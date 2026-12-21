import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { ETIQUETA_PAUTA } from "@/lib/pauta-cache";
import { createServerClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase-env";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { eDocente, eSuperAdmin } from "@/lib/gestao-auth";
import { ANO_LECTIVO } from "@/lib/admissao";

export const dynamic = "force-dynamic";

const CAMPOS = ["nota_portugues", "nota_historia"];
const erro = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Pauta do exame de admissão para quem lança as notas: docentes e super-admin */
async function comoDocente() {
  const supabase = createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: { getAll: () => cookies().getAll(), setAll: () => {} },
  });
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!eDocente(user) && !eSuperAdmin(user)) return null;
  const admin = getSupabaseAdmin();
  if (!admin || !user) return null;
  // Cada docente só vê e lança a disciplina do exame que lecciona (pelo nome das cadeiras que lhe estão atribuídas); o super-admin vê as duas
  let campos = CAMPOS;
  if (!eSuperAdmin(user)) {
    const { data: cadeiras } = await admin.from("docencia_cadeiras").select("cadeira_nome").eq("docente_id", user.id);
    const nomes = (cadeiras ?? []).map((c) => String(c.cadeira_nome).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase());
    campos = CAMPOS.filter((c) => nomes.some((n) => n.includes(c === "nota_portugues" ? "portugu" : "histor")));
  }
  return { admin, campos };
}

export async function GET(request: Request) {
  const acesso = await comoDocente();
  if (!acesso) return erro("Sem permissão", 403);
  const { admin, campos } = acesso;
  const { searchParams } = new URL(request.url);
  const { data, error } = await admin
    .from("pauta_admissao")
    .select(`id, apelido, nome, updated_at, ${campos.join(", ")}`)
    .eq("ano_lectivo", ANO_LECTIVO)
    .eq("curso", searchParams.get("curso") || "")
    .eq("regime", searchParams.get("regime") || "")
    .order("apelido")
    .order("nome");
  if (error) return erro(error.message, 400);
  return NextResponse.json({ linhas: data, campos });
}

/** Só muda uma nota de uma linha que já existe: não cria linhas nem contas */
export async function POST(request: Request) {
  const acesso = await comoDocente();
  if (!acesso) return erro("Sem permissão", 403);
  const { admin, campos } = acesso;
  const { id, campo, valor } = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if (!campos.includes(String(campo)) || typeof valor !== "number" || !(valor >= 0 && valor <= 20)) {
    return erro("Indique uma nota entre 0 e 20", 400);
  }
  const { data, error } = await admin
    .from("pauta_admissao")
    .update({ [String(campo)]: Math.round(valor * 10) / 10, updated_at: new Date().toISOString() })
    .eq("id", String(id))
    .eq("ano_lectivo", ANO_LECTIVO)
    .select("id");
  if (error) return erro(error.message, 400);
  if (!data.length) return erro("Linha não encontrada", 404);
  revalidateTag(ETIQUETA_PAUTA);
  return NextResponse.json({ ok: true });
}
