import { todasContas } from "@/lib/todas-contas";
import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { eSuperAdmin } from "@/lib/gestao-auth";
import { lerMinutas } from "@/lib/minutas-servidor";
import { CURSOS_DOCENCIA } from "@/lib/docencia";
import { ANEXO_MAX, ANEXO_TIPOS, ESTADOS_MINUTA, validarMinuta } from "@/lib/minutas";

export const dynamic = "force-dynamic";

const BALDE = "esj-minutas";
const erro = (mensagem: string, status: number) => NextResponse.json({ error: mensagem }, { status });

async function quem() {
  const sessao = createServerSupabase();
  const user = sessao ? (await sessao.auth.getUser()).data.user : null;
  return { user, admin: getSupabaseAdmin() };
}

/** Os pedidos de quem está ligado; com ?todos=1, todos (só administradores). */
export async function GET(request: Request) {
  const { user, admin } = await quem();
  if (!user) return erro("Entre na sua conta", 401);
  if (!admin) return erro("Chave de serviço não configurada no servidor", 503);
  const todos = new URL(request.url).searchParams.get("todos") === "1";
  if (todos && !eSuperAdmin(user)) return erro("Sem permissão", 403);

  let consulta = admin.from("pedidos_minuta").select("*").order("id", { ascending: false }).limit(500);
  if (!todos) consulta = consulta.eq("user_id", user.id);
  const deUm = new URL(request.url).searchParams.get("utilizador");
  if (todos && deUm) consulta = consulta.eq("user_id", deUm);
  const { data, error } = await consulta;
  if (error) return erro(error.message, 400);

  const caminhos = data.filter((p) => p.anexo).map((p) => p.anexo as string);
  const links = caminhos.length ? (await admin.storage.from(BALDE).createSignedUrls(caminhos, 600)).data ?? [] : [];
  return NextResponse.json({
    pedidos: data.map(({ user_id, anexo, ...p }) => ({ ...p, anexoUrl: links.find((l) => l.path === anexo)?.signedUrl ?? null })),
  });
}

/** Enviar um pedido, ou reenviar (com «id») o que voltou para correcção. */
export async function POST(request: Request) {
  const { user, admin } = await quem();
  if (!user) return erro("Entre na sua conta", 401);
  if (!admin) return erro("Chave de serviço não configurada no servidor", 503);

  const form = await request.formData().catch(() => null);
  const minuta = (await lerMinutas(admin)).find((m) => m.slug === String(form?.get("tipo") || ""));
  if (!form || !minuta) return erro("Pedido inválido", 400);
  const lido = validarMinuta(minuta, (n) => form.get(n));
  if ("erro" in lido) return erro(lido.erro, 400);

  // O nome, o curso e o regime vêm da turma. O número vem da conta aprovada; só a
  // secretaria o pode indicar, para preencher em nome de um estudante.
  const secretaria = eSuperAdmin(user);
  const numero = String((secretaria ? form.get("numero") : user.app_metadata?.esj_numero_estudante) || "")
    .trim()
    .toUpperCase();
  let pessoa: Record<string, string>;
  if (numero) {
    const turma = await admin.from("turma_estudantes").select("nome, curso, regime, ano").eq("numero_estudante", numero).limit(1);
    if (turma.error) return erro(turma.error.message, 400);
    const t = turma.data[0];
    if (!t) return erro("Este número não está na lista da turma", 400);
    pessoa = {
      Nome: t.nome,
      "N.º de estudante": numero,
      Curso: CURSOS_DOCENCIA.find((c) => c.slug === t.curso)?.titulo ?? t.curso,
      Ano: `${t.ano}º`,
      Regime: t.regime === "pos-laboral" ? "Pós-laboral" : "Laboral",
    };
  } else {
    if (!minuta.semNumero) return erro(secretaria ? "Indique o n.º de estudante" : "Este pedido é para estudantes com a conta aprovada pela secretaria", 403);
    const nome = String(form.get("nome") || "").trim().slice(0, 200);
    if (!nome) return erro("Preencha o campo «Nome completo»", 400);
    pessoa = { Nome: nome };
  }

  // O pedido fica na conta do estudante, para ele o ver no painel dele.
  let dono = user.id;
  if (secretaria && numero) {
    const contas = await todasContas(admin);
    if (contas.error) return erro(contas.error.message, 400);
    dono = contas.data.users.find((u) => String(u.app_metadata?.esj_numero_estudante || "").toUpperCase() === numero)?.id ?? user.id;
  }

  const id = Number(form.get("id")) || null;
  let anterior: { anexo: string | null } | null = null;
  if (id) {
    const r = await admin
      .from("pedidos_minuta")
      .select("anexo")
      .eq("id", id)
      .eq("user_id", user.id)
      .eq("tipo", minuta.slug)
      .eq("estado", "Em correcção")
      .maybeSingle();
    if (r.error) return erro(r.error.message, 400);
    if (!r.data) return erro("Este pedido já não está para correcção", 409);
    anterior = r.data;
  } else if (!secretaria) {
    // Limite para uma conta não encher o servidor de pedidos e anexos.
    const abertos = await admin
      .from("pedidos_minuta")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("estado", "Recebido");
    if (abertos.error) return erro(abertos.error.message, 400);
    if ((abertos.count ?? 0) >= 10) return erro("Já tem 10 pedidos por responder", 429);
  }

  let anexo = anterior?.anexo ?? null;
  const ficheiro = form.get("anexo");
  if (minuta.anexo && ficheiro instanceof File && ficheiro.size) {
    if (ficheiro.size > ANEXO_MAX) return erro("O anexo não pode passar de 5 MB", 400);
    if (!ANEXO_TIPOS.includes(ficheiro.type)) return erro("O anexo tem de ser PDF, JPG ou PNG", 400);
    const caminho = `${user.id}/${crypto.randomUUID()}.${ficheiro.type === "application/pdf" ? "pdf" : ficheiro.type === "image/png" ? "png" : "jpg"}`;
    const subida = await admin.storage.from(BALDE).upload(caminho, ficheiro, { contentType: ficheiro.type });
    if (subida.error) return erro("Não foi possível guardar o anexo", 400);
    anexo = caminho;
  }
  if (minuta.anexo && !anexo) return erro(`Junte o anexo «${minuta.anexo}»`, 400);

  const linha = { user_id: dono, tipo: minuta.slug, dados: { ...pessoa, ...lido.dados }, anexo, estado: "Recebido" };
  const gravado = id
    ? await admin.from("pedidos_minuta").update({ ...linha, decidido_em: null, decidido_por: null }).eq("id", id).select("id").single()
    : await admin.from("pedidos_minuta").insert(linha).select("id").single();
  const novoAnexo = anexo !== (anterior?.anexo ?? null) ? anexo : null;
  if (gravado.error) {
    if (novoAnexo) await admin.storage.from(BALDE).remove([novoAnexo]);
    return erro(gravado.error.message, 400);
  }
  if (novoAnexo && anterior?.anexo) await admin.storage.from(BALDE).remove([anterior.anexo]);
  return NextResponse.json({ ok: true, id: gravado.data.id });
}

/** { id, estado, resposta }: a decisão da secretaria. */
export async function PATCH(request: Request) {
  const { user, admin } = await quem();
  if (!user || !eSuperAdmin(user)) return erro("Sem permissão", 403);
  if (!admin) return erro("Chave de serviço não configurada no servidor", 503);

  const body = await request.json().catch(() => null);
  const id = Number(body?.id);
  const estado = String(body?.estado || "");
  const resposta = String(body?.resposta || "").trim().slice(0, 2000);
  if (!id || !ESTADOS_MINUTA.slice(1).includes(estado as never)) return erro("Pedido inválido", 400);
  if (estado !== "Aprovado" && !resposta) return erro("Escreva a resposta ao estudante", 400);

  const { error, count } = await admin
    .from("pedidos_minuta")
    .update({ estado, resposta: resposta || null, decidido_em: new Date().toISOString(), decidido_por: user.email }, { count: "exact" })
    .eq("id", id);
  if (error) return erro(error.message, 400);
  if (!count) return erro("Pedido não encontrado", 404);
  return NextResponse.json({ ok: true });
}
