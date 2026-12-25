// Histórico de propinas por semestre: uma entrada por estudante em `esj.definicoes` (só a chave de serviço lhe chega)
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase-env";
import { eSuperAdmin } from "@/lib/gestao-auth";
import { db, gravar, ler } from "@/lib/newsletter-armazem";
import { cobrarMpesa } from "@/lib/mpesa";
import { MPESA_PROPINAS, PROPINA_SEMESTRAL, type RegistoPropina } from "@/lib/propinas";

export const dynamic = "force-dynamic";

async function sessao() {
  const cookieStore = cookies();
  const supabase = createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} },
  });
  return (await supabase.auth.getUser()).data.user;
}

async function secretaria() {
  const user = await sessao();
  return user && eSuperAdmin(user) ? user : null;
}

const erro = (error: string, status: number) => NextResponse.json({ error }, { status });
const chave = (numero: string) => (/^[A-Z0-9/-]{3,30}$/i.test(numero) ? `propinas:${numero.toUpperCase()}` : null);

const BALDE = "esj-inscricoes"; // privado
const TIPOS: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };
const hoje = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Maputo" }).format(new Date());
const novaFactura = () => `FT-${hoje().slice(0, 4)}-${Date.now().toString(36).toUpperCase()}`;
const registosDe = async (k: string) => (await ler<{ registos: RegistoPropina[] }>(k))?.registos ?? [];

/** Troca o registo do semestre e grava. */
async function gravarRegisto(k: string, novo: RegistoPropina, autor: string) {
  const outros = (await registosDe(k)).filter((r) => r.ano !== novo.ano || r.semestre !== novo.semestre);
  const registos = [...outros, novo];
  await gravar(k, { registos, actualizadoPor: autor });
  return registos;
}

/** Depois de um pagamento, sem nada em dívida, a situação do estudante passa a regularizada. */
async function regularizar(numero: string, registos: RegistoPropina[], autor: string) {
  if (registos.some((r) => r.estado === "falta" || r.estado === "recusado" || r.estado === "analise")) return false;
  const { error } = await db()
    .from("situacao_estudante")
    .update({ regularizado: true, updated_at: new Date().toISOString(), updated_by: autor })
    .eq("numero_estudante", numero);
  if (error) throw new Error(error.message);
  return true;
}

/** O estudante paga por M-Pesa (fica pago com factura) ou envia o comprovativo (fica em análise). */
async function pagar(request: Request) {
  const user = await sessao();
  const numero = String(user?.app_metadata?.esj_numero_estudante || "").toUpperCase();
  const k = chave(numero);
  if (!user || !k) return erro("A sua conta não tem número de estudante", 403);
  const form = await request.formData().catch(() => null);
  const ano = Number(form?.get("ano"));
  const semestre = Number(form?.get("semestre"));
  if (!form || !(ano >= 1 && ano <= 6) || !(semestre === 1 || semestre === 2)) return erro("Ano ou semestre inválido", 400);
  const anterior = (await registosDe(k)).find((r) => r.ano === ano && r.semestre === semestre);
  if (anterior?.estado === "pago") return erro("Este semestre já está pago", 409);
  if (anterior?.estado === "analise") return erro("Já há um comprovativo deste semestre por confirmar", 409);

  // O valor sai do regime que a secretaria regista, nunca do que o navegador manda
  const { data: situacao } = await db().from("situacao_estudante").select("regime").eq("numero_estudante", numero).maybeSingle();
  const valor = `${PROPINA_SEMESTRAL[situacao?.regime === "pos-laboral" ? "pos-laboral" : "diurno"]} MT`;
  const base = { ano, semestre, valor, data: hoje() };
  const autor = user.email || numero;

  if (form.get("forma") === "M-Pesa") {
    if (!MPESA_PROPINAS) return erro("O pagamento por M-Pesa ainda não está disponível", 503);
    const referencia = await cobrarMpesa(String(form.get("telefone") || ""));
    if (!referencia) return erro("Indique um número M-Pesa válido (84 ou 85)", 400);
    const factura = novaFactura();
    const registos = await gravarRegisto(k, { ...base, estado: "pago", recibo: factura, factura, referencia, metodo: "M-Pesa" }, autor);
    // Um pagamento não prova que não falta mais nada: quem regulariza é a secretaria
    return NextResponse.json({ registos, regularizado: false });
  }

  const ficheiro = form.get("comprovativo");
  if (!(ficheiro instanceof File) || !TIPOS[ficheiro.type] || !ficheiro.size) return erro("Anexe o comprovativo em PDF, JPG ou PNG", 400);
  if (ficheiro.size > 3 * 1024 * 1024) return erro("O comprovativo não pode passar de 3 MB", 400);
  const recibo = String(form.get("recibo") || "").trim().slice(0, 60);
  if (!recibo) return erro("Indique o número do recibo", 400);
  const referencia = String(form.get("referencia") || "").trim().slice(0, 60);
  if (!referencia) return erro("Indique o número da referência", 400);
  const comprovativo = `propinas/${numero}/${crypto.randomUUID()}.${TIPOS[ficheiro.type]}`;
  const envio = await db().storage.from(BALDE).upload(comprovativo, ficheiro, { contentType: ficheiro.type });
  if (envio.error) throw new Error(envio.error.message);
  const registos = await gravarRegisto(k, { ...base, estado: "analise", recibo, referencia, comprovativo, metodo: "Transferência bancária" }, autor);
  return NextResponse.json({ registos, regularizado: false });
}

export async function POST(request: Request) {
  try {
    if (request.headers.get("content-type")?.startsWith("multipart/")) return await pagar(request);

    // A secretaria confirma ou recusa um comprovativo
    const user = await secretaria();
    if (!user) return erro("Sem permissão", 403);
    const body = await request.json().catch(() => null);
    const numero = String(body?.numero || "").toUpperCase();
    const k = chave(numero);
    const registo = k ? (await registosDe(k)).find((r) => r.ano === Number(body?.ano) && r.semestre === Number(body?.semestre)) : null;
    if (!k || !registo || registo.estado !== "analise") return erro("Não há comprovativo por confirmar", 409);
    const autor = user.email || "secretaria";
    if (body?.accao === "recusar") {
      return NextResponse.json({ registos: await gravarRegisto(k, { ...registo, estado: "recusado", confirmadoPor: autor }, autor) });
    }
    if (body?.accao !== "confirmar") return erro("Pedido inválido", 400);
    const factura = novaFactura();
    const registos = await gravarRegisto(k, { ...registo, estado: "pago", recibo: registo.recibo || factura, factura, confirmadoPor: autor }, autor);
    if (body?.semDivida === true) await regularizar(numero, registos, autor);
    return NextResponse.json({ registos });
  } catch (e: any) {
    return erro(e.message, 400);
  }
}

/** Sem «numero», o estudante lê o seu (o número vem da conta, que só o servidor escreve); com «numero», só a secretaria. */
export async function GET(request: Request) {
  const user = await sessao();
  const params = new URL(request.url).searchParams;
  const pedido = params.get("numero");
  // Todos os pagamentos (menu Propinas da administração e da secretaria)
  if (params.has("todos")) {
    if (!user || !eSuperAdmin(user)) return erro("Sem permissão", 403);
    const { data, error } = await db().from("definicoes").select("chave, valor").like("chave", "propinas:%");
    if (error) return erro(error.message, 400);
    const linhas = (data ?? []).flatMap((l: any) => (l.valor?.registos ?? []).map((r: RegistoPropina) => ({ ...r, numero: l.chave.slice("propinas:".length) })));
    return NextResponse.json({ linhas });
  }
  // Números com comprovativos por confirmar (lista da secretaria)
  if (params.has("pendentes")) {
    if (!user || !eSuperAdmin(user)) return erro("Sem permissão", 403);
    const { data, error } = await db().from("definicoes").select("chave, valor").like("chave", "propinas:%");
    if (error) return erro(error.message, 400);
    const pendentes = (data ?? []).filter((l: any) => l.valor?.registos?.some((r: RegistoPropina) => r.estado === "analise"));
    return NextResponse.json({ numeros: pendentes.map((l: any) => l.chave.slice("propinas:".length)) });
  }
  if (!user || (pedido !== null && !eSuperAdmin(user))) return erro("Sem permissão", 403);
  const proprio = String(user.app_metadata?.esj_numero_estudante || "");
  if (pedido === null && !proprio) return NextResponse.json({ registos: [] });
  const k = chave(pedido ?? proprio);
  if (!k) return erro("Número de estudante inválido", 400);
  try {
    // «ficheiro=ano-semestre» abre o comprovativo (o próprio ou a secretaria)
    const ficheiro = params.get("ficheiro");
    if (ficheiro) {
      const registo = (await registosDe(k)).find((r) => `${r.ano}-${r.semestre}` === ficheiro);
      if (!registo?.comprovativo) return erro("Comprovativo não encontrado", 404);
      const { data, error } = await db().storage.from(BALDE).createSignedUrl(registo.comprovativo, 60);
      if (error) throw new Error(error.message);
      return NextResponse.redirect(data.signedUrl);
    }
    return NextResponse.json({ registos: await registosDe(k), numero: k.slice("propinas:".length) });
  } catch (e: any) {
    return erro(e.message, 400);
  }
}

export async function PUT(request: Request) {
  const user = await secretaria();
  if (!user) return erro("Sem permissão", 403);
  const body = await request.json().catch(() => null);
  const k = chave(String(body?.numero || ""));
  if (!k || !Array.isArray(body?.registos) || body.registos.length > 20) return erro("Pedido inválido", 400);
  const registos = body.registos.map((r: any) => ({
    ano: Number(r?.ano),
    semestre: Number(r?.semestre),
    estado: ["pago", "falta", "analise", "recusado"].includes(r?.estado) ? r.estado : "",
    valor: String(r?.valor || "").slice(0, 20),
    recibo: String(r?.recibo || "").slice(0, 60),
    data: /^\d{4}-\d{2}-\d{2}$/.test(r?.data) ? r.data : "",
  }));
  if (registos.some((r: any) => !(r.ano >= 1 && r.ano <= 6) || !(r.semestre === 1 || r.semestre === 2))) return erro("Ano ou semestre inválido", 400);
  try {
    // O que veio do estudante (comprovativo, factura) não se perde; um formulário aberto antes do envio não o apaga
    const antes = await registosDe(k);
    const juntos = registos.map((r: any) => {
      const guardado = antes.find((a) => a.ano === r.ano && a.semestre === r.semestre);
      if (!guardado?.metodo) return r;
      return r.estado !== "pago" && !r.recibo ? guardado : { ...guardado, ...r };
    });
    const fora = antes.filter((a) => a.metodo && !juntos.some((r: any) => r.ano === a.ano && r.semestre === a.semestre));
    await gravar(k, { registos: [...juntos, ...fora], actualizadoPor: user.email });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return erro(e.message, 400);
  }
}
