import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase-env";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { eContaEsj, eliminarContaEsj } from "@/lib/contas-esj";
import { eSuperAdmin } from "@/lib/gestao-auth";

export const dynamic = "force-dynamic";


/**
 * Confirma que quem chamou a rota é super-admin. Esta rota usa a service
 * role key (acesso total à autenticação — cria, altera e apaga QUALQUER
 * conta), por isso não pode ficar ao mesmo nível de "sessão iniciada" do
 * resto do painel: teria de ser sempre este critério mais estrito.
 */
async function pedirSuperAdmin() {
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
  const { data } = await supabase.auth.getUser();
  return eSuperAdmin(data.user);
}

/** As falhas do serviço de contas chegam em inglês; desconhecidas vão tal como vêm */
function motivo(msg: string) {
  if (/already.*(registered|exists)/i.test(msg)) return "o correio já está em uso noutra conta";
  if (/invalid.*(email|format)|validate email/i.test(msg)) return "o correio não é válido";
  if (/password/i.test(msg)) return "a palavra-passe não foi aceite, use pelo menos 6 caracteres";
  if (/database error/i.test(msg)) return "a base de dados recusou o pedido";
  if (/timeout|context|fetch failed/i.test(msg)) return "o serviço de contas não respondeu, tente de novo";
  return msg;
}

export async function GET() {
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
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 200 });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const docentes = data.users
    .filter((u) => eContaEsj(u, "docente"))
    .map((u) => ({
      id: u.id,
      email: u.email,
      nome: u.user_metadata?.full_name || null,
      createdAt: u.created_at,
    }));
  return NextResponse.json({ docentes });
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
  const email = String(body?.email || "").trim();
  // Sem palavra-passe: fica uma aleatória que ninguém vê; define-se depois em «Editar»
  const password = String(body?.password || "") || crypto.randomUUID();
  const nome = String(body?.nome || "").trim();

  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Indique um correio válido." }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json(
      { error: "A palavra-passe deve ter pelo menos 6 caracteres." },
      { status: 400 }
    );
  }

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { esj_role: "docente", esj_criada: true, sites: ["esj"] },
    user_metadata: { full_name: nome || undefined },
  });
  if (!error) return NextResponse.json({ ok: true, id: data.user?.id });

  // Correio já pertence a outra conta: em vez de falhar, concede-lhe o
  // papel de docente — mas nunca lhe repõe a palavra-passe (é a conta de
  // outra pessoa) nem toca em contas que já sejam de administração.
  if (/already.*registered|already.*exists/i.test(error.message)) {
    const { data: lista, error: listErr } = await admin.auth.admin.listUsers({ perPage: 200 });
    if (listErr) return NextResponse.json({ error: listErr.message }, { status: 400 });
    const existente = lista.users.find(
      (u) => (u.email || "").toLowerCase() === email.toLowerCase()
    );
    if (!existente) return NextResponse.json({ error: error.message }, { status: 400 });

    // Indicar o correio é a aprovação; só a administração não passa a docente.
    if (eContaEsj(existente, "administrador")) {
      return NextResponse.json(
        { error: "Este correio já está em uso noutra conta, que não foi alterada" },
        { status: 400 }
      );
    }

    const { data: actualizado, error: updErr } = await admin.auth.admin.updateUserById(existente.id, {
      app_metadata: { esj_role: "docente" },
    });
    if (updErr) return NextResponse.json({ error: updErr.message }, { status: 400 });
    return NextResponse.json({ ok: true, id: actualizado.user?.id, actualizado: true });
  }

  return NextResponse.json({ error: `A conta não foi criada: ${motivo(error.message)}` }, { status: 400 });
}

/** Editar uma conta de docente: nome, correio e, se vier, a palavra-passe */
export async function PATCH(request: Request) {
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
  const email = String(body?.email || "").trim();
  const password = String(body?.password || "");
  const nome = String(body?.nome || "").trim();
  if (!email.includes("@")) return NextResponse.json({ error: "Indique um correio válido." }, { status: 400 });
  if (password && password.length < 6) {
    return NextResponse.json({ error: "A palavra-passe deve ter pelo menos 6 caracteres." }, { status: 400 });
  }

  const { data: alvo } = id ? await admin.auth.admin.getUserById(id) : { data: { user: null } };
  if (!alvo.user || !eContaEsj(alvo.user, "docente")) {
    return NextResponse.json({ error: "Conta de docente não encontrada" }, { status: 404 });
  }
  const { error } = await admin.auth.admin.updateUserById(id, {
    user_metadata: { full_name: nome },
    ...(email.toLowerCase() !== (alvo.user.email || "").toLowerCase() ? { email, email_confirm: true } : {}),
    ...(password ? { password } : {}),
  });
  if (error) return NextResponse.json({ error: `A conta não foi alterada: ${motivo(error.message)}` }, { status: 400 });
  return NextResponse.json({ ok: true });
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

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") || "";
  if (!id) return NextResponse.json({ error: "Indique a conta a eliminar." }, { status: 400 });

  const { data: alvo } = await admin.auth.admin.getUserById(id);
  if (!alvo.user || !eContaEsj(alvo.user, "docente")) {
    return NextResponse.json({ error: "Conta de docente não encontrada" }, { status: 404 });
  }

  // Com cadeiras ou notas, a conta só sai depois de passarem para o docente escolhido
  const [notas, antigas] = await Promise.all([
    admin.from("estudantes_notas").select("curso, cadeira_codigo").eq("docente_id", id),
    admin.from("docencia_cadeiras").select("curso, cadeira_codigo, cadeira_nome, ano, semestre, turma").eq("docente_id", id),
  ]);
  if (notas.error || antigas.error) {
    return NextResponse.json({ error: "Não foi possível ver as cadeiras deste docente" }, { status: 503 });
  }
  if (notas.data.length || antigas.data.length) {
    const para = searchParams.get("para") || "";
    const novo = para && para !== id ? (await admin.auth.admin.getUserById(para)).data.user : null;
    if (!novo || !eContaEsj(novo, "docente")) {
      const quem = alvo.user.user_metadata?.full_name || alvo.user.email;
      return NextResponse.json(
        { error: `${quem} tem cadeiras ou notas. Escolha o docente que passa a ficar com elas`, precisaDocente: true },
        { status: 409 }
      );
    }
    const falhou = () => NextResponse.json({ error: "Não foi possível passar as cadeiras. A conta não foi eliminada" }, { status: 400 });
    const chave = (c: { curso: string; cadeira_codigo: string }) => `${c.curso}::${c.cadeira_codigo}`;
    const dele = await admin.from("docencia_cadeiras").select("curso, cadeira_codigo").eq("docente_id", para);
    if (dele.error) return falhou();
    const jaTem = new Set(dele.data.map(chave));
    const faltam = antigas.data.filter((c) => !jaTem.has(chave(c)));
    if (faltam.length) {
      const r = await admin.from("docencia_cadeiras").insert(faltam.map((c) => ({ ...c, docente_id: para, docente_email: novo.email })));
      if (r.error) return falhou();
    }
    // Nas pautas já publicadas fica o nome de quem as lançou
    const nome = String(novo.user_metadata?.full_name || "");
    if (nome) {
      const r = await admin.from("estudantes_notas").update({ docente_nome: nome }).eq("docente_id", id).eq("publicado", false);
      if (r.error) return falhou();
    }
    const r = await admin.from("estudantes_notas").update({ docente_id: para }).eq("docente_id", id);
    if (r.error) return falhou();
  }

  const { error } = await eliminarContaEsj(admin, alvo.user);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
