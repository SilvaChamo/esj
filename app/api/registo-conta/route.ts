// Registo de conta pelo servidor: a conta nasce já marcada como da ESJ (`app_metadata.sites`, que o utilizador não escreve)
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { enviarUmEmail, siteUrl } from "@/lib/email";
import { gravarFoto, lerFoto } from "@/lib/foto-perfil-servidor";

export const dynamic = "force-dynamic";

const CURSOS = ["jornalismo", "publicidade-e-marketing", "relacoes-publicas", "biblioteconomia-e-documentacao"];
const REGIMES = ["diurno", "pos-laboral"];
const erro = (error: string, status: number) => NextResponse.json({ error }, { status });

// shortcut: contador em memória (uma instância), 5 pedidos por hora e por endereço; usar a base se houver mais instâncias
const pedidos = new Map<string, number[]>();
function demasiados(ip: string) {
  const agora = Date.now();
  const recentes = (pedidos.get(ip) || []).filter((t) => agora - t < 3_600_000);
  recentes.push(agora);
  pedidos.set(ip, recentes);
  return recentes.length > 5;
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.includes("application/json")) return erro("Pedido inválido", 400);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "?";
  if (demasiados(ip)) return erro("Demasiados pedidos. Tente mais tarde.", 429);

  const b = await request.json().catch(() => null);
  const nome = String(b?.nome || "").trim().slice(0, 120);
  const email = String(b?.email || "").trim().toLowerCase();
  const password = String(b?.password || "");
  const tipo = b?.tipo === "docente" ? "docente" : "estudante";
  const curso = CURSOS.includes(b?.curso) ? b.curso : "jornalismo";
  const regime = REGIMES.includes(b?.regime) ? b.regime : "diurno";
  const ano = [1, 2, 3, 4].includes(Number(b?.ano)) ? Number(b.ano) : 1;
  const numeroEstudante = String(b?.numeroEstudante || "").trim().toUpperCase().slice(0, 30);

  if (!nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return erro("Preencha o nome e um correio válido.", 400);
  if (password.length < 6) return erro("A palavra-passe deve ter pelo menos 6 caracteres.", 400);

  const admin = getSupabaseAdmin();
  if (!admin) return erro("Chave de serviço em falta no servidor", 503);

  // Cria a conta por confirmar e devolve a ligação de confirmação; o correio vai nosso, não do Supabase
  const { data, error } = await admin.auth.admin.generateLink({
    type: "signup",
    email,
    password,
    options: {
      data: { full_name: nome, tipo, curso, regime, numero_estudante: numeroEstudante, ano },
      redirectTo: `${siteUrl(request)}/entrar`,
    },
  });
  if (error || !data.user) {
    return erro(/already.*registered|already.*exists/i.test(error?.message || "") ? "Já existe uma conta com este correio." : "Não foi possível criar a conta.", 400);
  }
  const { error: marca } = await admin.auth.admin.updateUserById(data.user.id, { app_metadata: { sites: ["esj"] } });
  if (marca) {
    await admin.auth.admin.deleteUser(data.user.id);
    return erro("Não foi possível criar a conta.", 400);
  }

  // A foto é opcional: se falhar, a conta fica criada e envia-se depois nas Configurações
  const foto = lerFoto(b?.foto);
  if (foto) {
    try {
      await admin.auth.admin.updateUserById(data.user.id, { user_metadata: { esj_foto: await gravarFoto(admin, foto) } });
    } catch (e) {
      console.error("Foto do registo não gravada", e);
    }
  }

  const ligacao = data.properties.action_link;
  try {
    await enviarUmEmail(
      email,
      "Confirme o seu correio na ESJ",
      `<p>Olá ${nome.replace(/[<>&]/g, "")},</p><p>Para activar a sua conta na Escola Superior de Jornalismo, confirme o correio:</p><p><a href="${ligacao}">Confirmar o correio</a></p><p>Se não pediu esta conta, ignore esta mensagem</p>`,
    );
  } catch {
    // Sem o correio a conta ficava presa: apaga-se para a pessoa poder tentar de novo
    await admin.auth.admin.deleteUser(data.user.id);
    return erro("Não foi possível enviar o correio de confirmação. Tente mais tarde.", 502);
  }
  return NextResponse.json({ ok: true, id: data.user.id });
}
