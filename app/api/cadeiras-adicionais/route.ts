import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { pedirSuperAdmin } from "@/lib/gestao-api-auth";
import { CURRICULOS_ESJ } from "@/lib/curriculo";
import { empurrar, iniciaisDoCodigo } from "@/lib/codigos-cadeiras";
import type { CursoDocenciaSlug } from "@/lib/docencia";

export const dynamic = "force-dynamic";

const CURSOS_VALIDOS = [
  "jornalismo",
  "publicidade-e-marketing",
  "relacoes-publicas",
  "biblioteconomia-e-documentacao",
];

/** As cadeiras de um curso com o código actual (base: o código no plano, se vier dele). */
async function cadeirasDoCurso(admin: NonNullable<ReturnType<typeof getSupabaseAdmin>>, curso: CursoDocenciaSlug) {
  const [plano, extras] = await Promise.all([
    admin.from("cadeiras_overrides").select("codigo, codigo_novo").eq("curso", curso),
    admin.from("cadeiras_adicionais").select("id, codigo").eq("curso", curso),
  ]);
  if (plano.error) throw plano.error;
  if (extras.error) throw extras.error;
  const novos = new Map((plano.data ?? []).map((o) => [o.codigo, o.codigo_novo]));
  return [
    ...CURRICULOS_ESJ[curso].cadeiras.map((c) => ({
      id: null as string | null,
      codigo: (novos.get(c.codigo) || c.codigo) as string,
      base: c.codigo as string | null,
    })),
    ...(extras.data ?? []).map((e) => ({ id: e.id as string | null, codigo: e.codigo as string, base: null })),
  ];
}

/** Erro a mostrar se o código não tiver as iniciais do curso. */
function iniciaisErradas(curso: CursoDocenciaSlug, codigo: string): string | null {
  const iniciais = iniciaisDoCodigo(CURRICULOS_ESJ[curso].cadeiras[0].codigo);
  return iniciaisDoCodigo(codigo) === iniciais ? null : `O código deste curso é ${iniciais} seguido do número`;
}

export async function POST(request: Request) {
  if (!(await pedirSuperAdmin())) {
    return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
  }
  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: "Chave de serviço do Supabase não configurada no servidor." },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const curso = String(body?.curso || "");
  const codigo = String(body?.codigo || "").trim().toUpperCase();
  const nome = String(body?.nome || "").trim();
  const ano = Number(body?.ano);
  const semestre = Number(body?.semestre);

  if (!CURSOS_VALIDOS.includes(curso)) {
    return NextResponse.json({ error: "Curso inválido." }, { status: 400 });
  }
  if (!codigo || !nome) {
    return NextResponse.json({ error: "Indique o código e o nome da cadeira." }, { status: 400 });
  }
  if (!Number.isInteger(ano) || ano < 1 || ano > 4) {
    return NextResponse.json({ error: "Ano inválido." }, { status: 400 });
  }
  if (semestre !== 1 && semestre !== 2) {
    return NextResponse.json({ error: "Semestre inválido." }, { status: 400 });
  }
  const erroIniciais = iniciaisErradas(curso as CursoDocenciaSlug, codigo);
  if (erroIniciais) {
    return NextResponse.json({ error: erroIniciais }, { status: 400 });
  }
  // Se o código já estiver ocupado, essa cadeira e as seguidas avançam um.
  const doCurso = await cadeirasDoCurso(admin, curso as CursoDocenciaSlug);
  const mapa = empurrar(doCurso.map((c) => c.codigo), codigo).map((m) => ({
    ...m,
    curso,
    base: doCurso.find((c) => c.codigo === m.antigo)!.base,
  }));
  const { data, error } = await admin.rpc("inserir_cadeira", {
    p_curso: curso,
    p_codigo: codigo,
    p_nome: nome,
    p_ano: ano,
    p_semestre: semestre,
    p_mapa: mapa,
  });

  if (error) {
    if (/Could not find the|PGRST20[25]|schema cache/i.test(error.message)) {
      return NextResponse.json(
        { error: "A tabela cadeiras_adicionais ainda não existe.", needsSchema: true },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, cadeira: data });
}

export async function PUT(request: Request) {
  if (!(await pedirSuperAdmin())) {
    return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
  }
  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: "Chave de serviço do Supabase não configurada no servidor." },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const id = String(body?.id || "");
  const curso = String(body?.curso || "");
  const codigo = String(body?.codigo || "").trim().toUpperCase();
  const nome = String(body?.nome || "").trim();
  const ano = Number(body?.ano);
  const semestre = Number(body?.semestre);

  if (!id) {
    return NextResponse.json({ error: "Cadeira não indicada." }, { status: 400 });
  }
  if (!CURSOS_VALIDOS.includes(curso)) {
    return NextResponse.json({ error: "Curso inválido." }, { status: 400 });
  }
  if (!codigo || !nome) {
    return NextResponse.json({ error: "Indique o código e o nome da cadeira." }, { status: 400 });
  }
  if (!Number.isInteger(ano) || ano < 1 || ano > 4) {
    return NextResponse.json({ error: "Ano inválido." }, { status: 400 });
  }
  if (semestre !== 1 && semestre !== 2) {
    return NextResponse.json({ error: "Semestre inválido." }, { status: 400 });
  }
  const erroIniciais = iniciaisErradas(curso as CursoDocenciaSlug, codigo);
  if (erroIniciais) {
    return NextResponse.json({ error: erroIniciais }, { status: 400 });
  }
  const usado = (await cadeirasDoCurso(admin, curso as CursoDocenciaSlug)).some((c) => c.id !== id && c.codigo === codigo);
  if (usado) {
    return NextResponse.json({ error: "Este código já pertence a outra cadeira" }, { status: 400 });
  }

  const { data, error } = await admin
    .from("cadeiras_adicionais")
    .update({ curso, codigo, nome, ano, semestre })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    if (/duplicate key|unique/i.test(error.message)) {
      return NextResponse.json({ error: "Já existe uma cadeira com este código neste curso." }, { status: 400 });
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, cadeira: data });
}

export async function DELETE(request: Request) {
  if (!(await pedirSuperAdmin())) {
    return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
  }
  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: "Chave de serviço do Supabase não configurada no servidor." },
      { status: 503 }
    );
  }

  const id = new URL(request.url).searchParams.get("id") || "";
  if (!id) {
    return NextResponse.json({ error: "Cadeira não indicada." }, { status: 400 });
  }

  const { error } = await admin.from("cadeiras_adicionais").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
