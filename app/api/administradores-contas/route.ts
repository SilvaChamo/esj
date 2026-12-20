import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase-env";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { criadaPelaEsj, eContaEsj, eliminarContaEsj } from "@/lib/contas-esj";
import { eDono, eSuperAdmin } from "@/lib/gestao-auth";

export const dynamic = "force-dynamic";


/**
 * Devolve o utilizador autenticado se for super-admin, ou null. Esta rota
 * usa a service role key (acesso total à autenticação — cria, altera e
 * apaga QUALQUER conta, incluindo outras de administração), por isso não
 * pode ficar ao mesmo nível de "sessão iniciada" do resto do painel.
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
  return eSuperAdmin(data.user) ? data.user : null;
}

/** Nível da conta: Direcção ou Secretaria. Só separa as listas; os poderes são os de administrador. */
const AREAS = ["direccao", "secretaria"];
const areaDe = (v: unknown) => (AREAS.includes(String(v)) ? String(v) : null);

/** Director Pedagógico: administrador com «esj_dp». É o único que aprova pautas. */
const eDirector = (u: { app_metadata?: Record<string, unknown> } | null | undefined) => u?.app_metadata?.esj_dp === true;

/** Mudam papéis o Director e os administradores sem nível; contas de Direcção e de Secretaria não. */
const mandaNosPapeis = (u: { app_metadata?: Record<string, unknown> }) => eDirector(u) || !areaDe(u.app_metadata?.esj_area);
const semPoder = () => NextResponse.json({ error: "Sem permissão para mudar este papel ou esta conta" }, { status: 403 });

const PAPEIS: Record<string, Record<string, unknown>> = {
  director: { esj_role: "administrador", esj_dp: true },
  administrador: { esj_role: "administrador", esj_area: null, esj_dp: null },
  direccao: { esj_role: "administrador", esj_area: "direccao", esj_dp: null },
  secretaria: { esj_role: "administrador", esj_area: "secretaria", esj_dp: null },
  docente: { esj_role: "docente", esj_area: null, esj_dp: null },
};

export async function GET(request: Request) {
  const user = await pedirSuperAdmin();
  if (!user) {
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

  const area = areaDe(new URL(request.url).searchParams.get("area"));
  const administradores = data.users
    .filter((u) => eContaEsj(u, "administrador") && areaDe(u.app_metadata?.esj_area) === area)
    .map((u) => ({
      id: u.id,
      email: u.email,
      nome: u.user_metadata?.full_name || null,
      createdAt: u.created_at,
      souEu: u.id === user.id,
      director: eDirector(u),
    }));
  return NextResponse.json({ administradores, podeDarCargo: mandaNosPapeis(user) });
}

export async function POST(request: Request) {
  const user = await pedirSuperAdmin();
  if (!user) {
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
  const password = String(body?.password || "");
  const nome = String(body?.nome || "").trim();
  const director = body?.director === true;
  const area = areaDe(body?.area);
  const papel = { esj_role: "administrador", ...(area && { esj_area: area }), ...(director && { esj_dp: true }) };
  if (director && !mandaNosPapeis(user)) return semPoder();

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
    app_metadata: { ...papel, esj_criada: true },
    user_metadata: { role: "administrador", full_name: nome || undefined },
  });
  if (!error) return NextResponse.json({ ok: true, id: data.user?.id });

  // Correio já pertence a outra conta: em vez de falhar, concede-lhe o
  // papel de administrador — mas nunca lhe repõe a palavra-passe (é a
  // conta de outra pessoa).
  if (/already.*registered|already.*exists/i.test(error.message)) {
    const { data: lista, error: listErr } = await admin.auth.admin.listUsers({ perPage: 200 });
    if (listErr) return NextResponse.json({ error: listErr.message }, { status: 400 });
    const existente = lista.users.find(
      (u) => (u.email || "").toLowerCase() === email.toLowerCase()
    );
    if (!existente) return NextResponse.json({ error: error.message }, { status: 400 });

    // Contas de outros sites não recebem papéis da ESJ.
    if (!eContaEsj(existente)) {
      return NextResponse.json(
        { error: "Este correio já está em uso noutra conta, que não foi alterada" },
        { status: 400 }
      );
    }
    if (eDono(existente) && existente.id !== user.id) return semPoder();
    if (eDirector(existente) && !mandaNosPapeis(user)) return semPoder();
    const { data: actualizado, error: updErr } = await admin.auth.admin.updateUserById(existente.id, {
      app_metadata: { ...papel, esj_area: area },
    });
    if (updErr) return NextResponse.json({ error: updErr.message }, { status: 400 });
    return NextResponse.json({ ok: true, id: actualizado.user?.id, actualizado: true });
  }

  return NextResponse.json({ error: error.message }, { status: 400 });
}

export async function PUT(request: Request) {
  const user = await pedirSuperAdmin();
  if (!user) {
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
  const id = String(body?.id || "").trim();
  const nome = String(body?.nome || "").trim();
  const email = String(body?.email || "").trim();
  const password = String(body?.password || "").trim();

  if (!id) return NextResponse.json({ error: "Indique a conta a atualizar." }, { status: 400 });
  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Indique um correio válido." }, { status: 400 });
  }
  if (password && password.length < 6) {
    return NextResponse.json(
      { error: "A palavra-passe deve ter pelo menos 6 caracteres." },
      { status: 400 }
    );
  }

  const { data: existente, error: getErr } = await admin.auth.admin.getUserById(id);
  if (getErr || !existente.user) {
    return NextResponse.json({ error: getErr?.message || "Conta não encontrada." }, { status: 400 });
  }

  if (!eContaEsj(existente.user, "administrador")) {
    return NextResponse.json({ error: "Conta não encontrada" }, { status: 404 });
  }
  if (eDono(existente.user) && existente.user.id !== user.id) return semPoder();
  if (eDirector(existente.user) && !mandaNosPapeis(user)) return semPoder();
  const actual = eDirector(existente.user) ? "director" : areaDe(existente.user.app_metadata?.esj_area) ?? "administrador";
  const papel = String(body?.papel || "");
  const mudaPapel = Object.hasOwn(PAPEIS, papel) && papel !== actual;
  if (mudaPapel && !mandaNosPapeis(user)) return semPoder();
  // Ninguém muda o próprio papel: podia ficar sem acesso ou dar-se a si o cargo de Director.
  if (mudaPapel && id === user.id) return NextResponse.json({ error: "Não pode mudar o seu próprio papel" }, { status: 400 });
  if (!criadaPelaEsj(existente.user) && (password || email !== existente.user.email)) {
    return NextResponse.json(
      { error: "Esta conta é partilhada com outro site: o correio e a senha mudam-se lá" },
      { status: 400 }
    );
  }

  const updatePayload: {
    user_metadata: Record<string, unknown>;
    email: string;
    email_confirm: boolean;
    password?: string;
    app_metadata?: Record<string, unknown>;
  } = {
    user_metadata: { ...existente.user.user_metadata, full_name: nome || undefined },
    email,
    // Sem isto, o Supabase deixa o e-mail antigo activo à espera de
    // confirmação por link — uma correcção feita pela secretaria deve
    // aplicar-se de imediato.
    email_confirm: true,
  };
  if (password) updatePayload.password = password;
  if (mudaPapel) updatePayload.app_metadata = PAPEIS[papel];

  const { error } = await admin.auth.admin.updateUserById(id, updatePayload);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const user = await pedirSuperAdmin();
  if (!user) {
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

  // Nunca a partir daqui — evita que um administrador se tranque fora do
  // painel sem querer (não há forma de repor o próprio acesso sem outra
  // conta de administração já existente).
  if (id === user.id) {
    return NextResponse.json(
      { error: "Não pode eliminar a sua própria conta a partir daqui." },
      { status: 400 }
    );
  }

  const { data: alvo } = await admin.auth.admin.getUserById(id);
  if (!alvo.user || !eContaEsj(alvo.user, "administrador")) {
    return NextResponse.json({ error: "Conta não encontrada" }, { status: 404 });
  }
  if (eDono(alvo.user)) return semPoder();
  if (eDirector(alvo.user) && !eDirector(user)) return semPoder();
  const { error } = await eliminarContaEsj(admin, alvo.user);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
