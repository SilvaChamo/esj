// Histórico de propinas por semestre: uma entrada por estudante em `esj.definicoes` (só a chave de serviço lhe chega)
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase-env";
import { eSuperAdmin } from "@/lib/gestao-auth";
import { db, gravar, ler } from "@/lib/newsletter-armazem";
import { cobrarPropina } from "@/lib/mpesa";
import { guardarListaDoAno } from "@/lib/listas";
import { MPESA_PROPINAS, PROPINA_SEMESTRAL, situacaoDePropinas, type RegistoPropina } from "@/lib/propinas";
import { calcularSituacoes } from "@/lib/divida";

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

/** Inscrição do estudante (o ano mais adiantado) e a sua ficha na secretaria */
async function dadosDe(numero: string) {
  const [turma, ficha] = await Promise.all([
    db().from("turma_estudantes").select("nome, curso, regime, ano").eq("numero_estudante", numero).order("ano", { ascending: false }).limit(1),
    db().from("situacao_estudante").select("regularizado, matricula_estado").eq("numero_estudante", numero).maybeSingle(),
  ]);
  const falha = turma.error || ficha.error;
  if (falha) throw new Error(falha.message);
  return { turma: turma.data?.[0], ficha: ficha.data ?? undefined };
}

/** Grava a situação calculada dos pagamentos; quem paga e não tinha ficha passa a ter. */
async function actualizarSituacao(numero: string, registos: RegistoPropina[], autor: string) {
  const { turma, ficha } = await dadosDe(numero);
  const situacao = situacaoDePropinas(ficha ?? { regularizado: false }, turma?.ano, registos);
  const marca = { regularizado: situacao.regularizado, updated_at: new Date().toISOString(), updated_by: autor };
  const { error } = ficha
    ? await db().from("situacao_estudante").update(marca).eq("numero_estudante", numero)
    : turma
      ? await db().from("situacao_estudante").insert({ ...marca, numero_estudante: numero, nome: turma.nome, curso: turma.curso, regime: turma.regime })
      : { error: { message: "Estudante sem ficha e sem turma" } };
  if (error) throw new Error(error.message);
  return situacao;
}

async function regularizar(numero: string, registos: RegistoPropina[], autor: string) {
  // O pagamento já está gravado: uma falha aqui não o pode dar como falhado
  try {
    return await actualizarSituacao(numero, registos, autor);
  } catch (e) {
    console.error("[propinas] situação não actualizada:", numero, e);
    return { regularizado: false, emDivida: null, falhou: true };
  }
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

  const referencia = String(form.get("referencia") || "").trim().slice(0, 60);

  if (form.get("forma") === "M-Pesa") {
    if (!MPESA_PROPINAS) return erro("O pagamento por M-Pesa ainda não está disponível", 503);
    const cobranca = await cobrarPropina(String(form.get("telefone") || ""), Number(valor.split(" ")[0]));
    if ("erro" in cobranca) return erro(cobranca.erro, 400);
    const factura = novaFactura();
    const registos = await gravarRegisto(k, { ...base, estado: "pago", recibo: factura, factura, referencia: numero, transaccao: cobranca.referencia, telefone: cobranca.telefone, pagoEm: new Date().toISOString(), metodo: "M-Pesa" }, autor);
    // Cobrança automática: sem secretaria
    return NextResponse.json({ registos, ...(await regularizar(numero, registos, "M-Pesa")) });
  }

  const ficheiro = form.get("comprovativo");
  if (!(ficheiro instanceof File) || !TIPOS[ficheiro.type] || !ficheiro.size) return erro("Anexe o comprovativo em PDF, JPG ou PNG", 400);
  if (ficheiro.size > 3 * 1024 * 1024) return erro("O comprovativo não pode passar de 3 MB", 400);
  const recibo = String(form.get("recibo") || "").trim().slice(0, 60);
  if (!recibo) return erro("Indique o número do recibo", 400);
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
    return NextResponse.json({ registos, ...(await regularizar(numero, registos, autor)) });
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
  // Situação calculada de todos (gestão: fichas, listas e SMS)
  if (params.has("situacao")) {
    if (!user || !eSuperAdmin(user)) return erro("Sem permissão", 403);
    try {
      const situacoes = await calcularSituacoes();
      // O historial nunca impede a lista de abrir
      await guardarListaDoAno(situacoes).catch((e) => console.error("Historial das listas", e));
      return NextResponse.json({ situacoes });
    } catch (e: any) {
      return erro(e.message, 400);
    }
  }
  // Historial das listas por ano lectivo
  if (params.has("listas") || params.has("lista")) {
    if (!user || !eSuperAdmin(user)) return erro("Sem permissão", 403);
    const ano = Number(params.get("lista"));
    const { data, error } = await db().from("definicoes").select("chave, valor").like("chave", params.has("lista") ? `lista:${ano}:%` : "lista:%:%");
    if (error) return erro(error.message, 400);
    // Chaves «lista:ano:semestre»
    if (params.has("lista")) return NextResponse.json({ semestres: Object.fromEntries((data ?? []).map((l: any) => [l.chave.split(":")[2], l.valor?.linhas ?? []])) });
    return NextResponse.json({ anos: Array.from(new Set((data ?? []).map((l: any) => Number(l.chave.split(":")[1])))) });
  }
  // Números com comprovativos por confirmar (lista da secretaria)
  if (params.has("pendentes")) {
    if (!user || !eSuperAdmin(user)) return erro("Sem permissão", 403);
    const { data, error } = await db().from("definicoes").select("chave, valor").like("chave", "propinas:%");
    if (error) return erro(error.message, 400);
    const pendentes = (data ?? []).filter((l: any) => l.valor?.registos?.some((r: RegistoPropina) => r.estado === "analise"));
    const total = pendentes.reduce((n: number, l: any) => n + l.valor.registos.filter((r: RegistoPropina) => r.estado === "analise").length, 0);
    return NextResponse.json({ numeros: pendentes.map((l: any) => l.chave.slice("propinas:".length)), total });
  }
  if (!user || (pedido !== null && !eSuperAdmin(user))) return erro("Sem permissão", 403);
  const proprio = String(user.app_metadata?.esj_numero_estudante || "");
  if (pedido === null && !proprio) return NextResponse.json({ registos: [] });
  const k = chave(pedido ?? proprio);
  if (!k) return erro("Número de estudante inválido", 400);
  try {
    // «ficheiro=ano-semestre» abre o comprovativo (o próprio ou a secretaria); com «baixar», descarrega
    const ficheiro = params.get("ficheiro");
    if (ficheiro) {
      const registo = (await registosDe(k)).find((r) => `${r.ano}-${r.semestre}` === ficheiro);
      if (!registo?.comprovativo) return erro("Comprovativo não encontrado", 404);
      const { data, error } = await db().storage.from(BALDE).download(registo.comprovativo);
      if (error) throw new Error(error.message);
      const ext = registo.comprovativo.split(".").pop()!;
      const tipo = Object.keys(TIPOS).find((t) => TIPOS[t] === ext) ?? "application/octet-stream";
      const nome = `comprovativo-${k.slice("propinas:".length).replace(/\//g, "-")}-${ficheiro}.${ext}`;
      // Servido pelo próprio site para se poder imprimir
      return new NextResponse(data, {
        headers: {
          "Content-Type": tipo,
          "Content-Disposition": `${params.has("baixar") ? "attachment" : "inline"}; filename="${nome}"`,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, no-store",
        },
      });
    }
    const numero = k.slice("propinas:".length);
    const [registos, { turma, ficha }] = await Promise.all([registosDe(k), dadosDe(numero)]);
    return NextResponse.json({ registos, numero, ano: turma?.ano ?? null, regularizado: situacaoDePropinas(ficha, turma?.ano, registos).regularizado });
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
    await regularizar(String(body.numero).toUpperCase(), [...juntos, ...fora], user.email || "secretaria");
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return erro(e.message, 400);
  }
}
