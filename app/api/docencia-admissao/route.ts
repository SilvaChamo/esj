import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { ETIQUETA_PAUTA } from "@/lib/pauta-cache";
import { createServerClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase-env";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { eDocente, eSuperAdmin } from "@/lib/gestao-auth";
import { ANO_LECTIVO, classificacao, mediaFinal } from "@/lib/admissao";

export const dynamic = "force-dynamic";

const CAMPOS = ["nota_portugues", "nota_historia"];
const chaveJuri = (curso: string, regime: string) => `juri-admissao:${ANO_LECTIVO}:${curso}:${regime}`;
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
  // As três consultas ao mesmo tempo
  const [{ data: j }, { data, error }, { data: salas }] = await Promise.all([
  admin.from("definicoes").select("valor").eq("chave", chaveJuri(searchParams.get("curso") || "", searchParams.get("regime") || "")).maybeSingle(),
  admin
    .from("pauta_admissao")
    .select("id, apelido, nome, updated_at, nota_portugues, nota_historia, candidatura_protocolo")
    .eq("ano_lectivo", ANO_LECTIVO)
    .eq("curso", searchParams.get("curso") || "")
    .eq("regime", searchParams.get("regime") || "")
    .order("apelido")
    .order("nome"),
  admin.from("exame_salas").select("protocolo, sala").eq("ano_lectivo", ANO_LECTIVO),
  ]);
  const juri = typeof j?.valor === "string" ? j.valor : "";
  if (error) return erro(error.message, 400);
  // A turma do candidato é a sala de exame onde foi colocado
  const salaDe = new Map((salas ?? []).map((s) => [s.protocolo, s.sala]));
  // A média e o resultado vêm das duas notas; o docente só recebe a nota da disciplina que lecciona
  const linhas = data.map((l: Record<string, any>) => {
    const media = mediaFinal(Number(l.nota_portugues ?? 0), Number(l.nota_historia ?? 0));
    const linha: Record<string, unknown> = { sala: salaDe.get(l.candidatura_protocolo) ?? "", id: l.id, numero: l.candidatura_protocolo ?? "", apelido: l.apelido, nome: l.nome, updated_at: l.updated_at, media, resultado: classificacao(media) };
    for (const c of CAMPOS) linha[c] = l[c];
    return linha;
  });
  // Todos vêem as duas disciplinas; cada docente só altera a sua
  return NextResponse.json({ linhas, campos: CAMPOS, editaveis: campos, juri });
}

/** Só muda uma nota de uma linha que já existe: não cria linhas nem contas */
export async function POST(request: Request) {
  const acesso = await comoDocente();
  if (!acesso) return erro("Sem permissão", 403);
  const { admin, campos } = acesso;
  const { id, campo, valor, juri, curso, regime } = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  // Nº de júri da pauta (um por curso e regime)
  if (typeof juri === "string") {
    const { error } = await admin.from("definicoes").upsert({ chave: chaveJuri(String(curso || ""), String(regime || "")), valor: juri.trim().slice(0, 20), updated_at: new Date().toISOString() });
    return error ? erro(error.message, 400) : NextResponse.json({ ok: true });
  }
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
