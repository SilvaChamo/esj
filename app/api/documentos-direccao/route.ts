import { createHmac } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase-env";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { eSuperAdmin } from "@/lib/gestao-auth";
import { limparImagens } from "@/lib/assinaturas";

export const dynamic = "force-dynamic";

const TIPOS = ["anuncio", "comunicado"];
const IMAGEM = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/;

const falha = (mensagem: string, status = 400) =>
  NextResponse.json(
    { error: /Could not find the table|PGRST205|schema cache/i.test(mensagem) ? "A tabela dos documentos ainda não existe na base de dados" : mensagem },
    { status }
  );

async function utilizador() {
  const cookieStore = cookies();
  const supabase = createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {},
    },
  });
  return (await supabase.auth.getUser()).data.user;
}

export async function GET(request: Request) {
  const admin = getSupabaseAdmin();
  if (!admin) return falha("Base de dados não configurada no servidor", 503);

  // O site público só recebe o que já está assinado e publicado
  if (new URL(request.url).searchParams.has("publicos")) {
    const { data } = await admin
      .from("documentos_direccao")
      .select("id, tipo, titulo, assinado_em")
      .eq("estado", "publicado")
      .order("assinado_em", { ascending: false });
    return NextResponse.json({ documentos: data ?? [] });
  }

  const user = await utilizador();
  if (!user || !eSuperAdmin(user)) return falha("Sem permissão", 403);
  const { data, error } = await admin
    .from("documentos_direccao")
    .select("id, tipo, titulo, texto, estado, criado_em, assinado_por, assinado_em, codigo")
    .order("id", { ascending: false });
  if (error) return falha(error.message);
  const dp = user.app_metadata?.esj_dp === true;
  // A imagem da assinatura só é entregue ao próprio Director, para a pôr nas pautas
  if (new URL(request.url).searchParams.has("assinatura")) {
    if (!dp) return falha("Só o Director Pedagógico assina", 403);
    const { data: a } = await admin.from("assinaturas").select("imagem").eq("user_id", user.id).maybeSingle();
    return NextResponse.json({ imagem: a?.imagem ?? null });
  }
  const temAssinatura = dp && Boolean((await admin.from("assinaturas").select("user_id").eq("user_id", user.id).maybeSingle()).data);
  return NextResponse.json({ documentos: data, dp, temAssinatura });
}

export async function POST(request: Request) {
  const user = await utilizador();
  if (!user || !eSuperAdmin(user)) return falha("Sem permissão", 403);
  const admin = getSupabaseAdmin();
  if (!admin) return falha("Base de dados não configurada no servidor", 503);
  const dp = user.app_metadata?.esj_dp === true;
  const body = await request.json().catch(() => null);
  const acao = String(body?.acao || "");
  const id = Number(body?.id) || 0;

  if (acao === "gravar") {
    const tipo = String(body?.tipo || "");
    const titulo = String(body?.titulo || "").trim();
    const texto = String(body?.texto || "").trim();
    if (!TIPOS.includes(tipo) || !titulo || !texto) return falha("Indique o tipo, o título e o texto");
    const documento = { tipo, titulo, texto };
    const { data, error } = id
      ? await admin.from("documentos_direccao").update(documento).eq("id", id).eq("estado", "por_assinar").select("id")
      : await admin.from("documentos_direccao").insert(documento).select("id");
    if (error) return falha(error.message);
    if (!data?.length) return falha("Um documento assinado não se altera");
    return NextResponse.json({ ok: true, id: data[0].id });
  }

  // Assinatura e publicação: só o Director Pedagógico
  if (!dp) return falha("Só o Director Pedagógico assina e publica", 403);

  if (acao === "assinatura") {
    const imagem = String(body?.imagem || "");
    if (imagem.length > 140_000 || !IMAGEM.test(imagem)) return falha("Escolha uma imagem PNG ou JPEG");
    const { error } = await admin.from("assinaturas").upsert({ user_id: user.id, imagem });
    if (error) return falha(error.message);
    limparImagens();
    return NextResponse.json({ ok: true });
  }

  if (acao === "assinar") {
    // Electrónica por omissão; com a imagem da assinatura se o Director a pedir
    const assinatura = body?.comImagem ? (await admin.from("assinaturas").select("imagem").eq("user_id", user.id).maybeSingle()).data : null;
    if (body?.comImagem && !assinatura) return falha("Carregue primeiro a sua assinatura");
    const nome = String(user.user_metadata?.full_name || user.email);
    const data = new Date().toISOString();
    // Primeiro fecha-se o documento (deixa de se poder editar) e o código sai do texto que ficou fechado.
    // Filtrar pelo texto poria o documento inteiro no endereço do pedido
    const { data: doc, error } = await admin
      .from("documentos_direccao")
      .update({ estado: "publicado", assinado_por: nome, assinado_em: data, assinatura: assinatura?.imagem ?? null })
      .eq("id", id)
      .eq("estado", "por_assinar")
      .select("titulo, texto")
      .maybeSingle();
    if (error) return falha(error.message);
    if (!doc) return falha("Documento não encontrado ou já assinado");
    const codigo = createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY || "")
      .update(JSON.stringify([id, doc.titulo, doc.texto, nome, data]))
      .digest("hex")
      .slice(0, 12)
      .toUpperCase();
    const gravado = await admin.from("documentos_direccao").update({ codigo }).eq("id", id);
    if (gravado.error) return falha(gravado.error.message);
    return NextResponse.json({ ok: true });
  }

  return falha("Pedido desconhecido");
}

export async function DELETE(request: Request) {
  const user = await utilizador();
  if (!user || !eSuperAdmin(user)) return falha("Sem permissão", 403);
  const admin = getSupabaseAdmin();
  if (!admin) return falha("Base de dados não configurada no servidor", 503);
  const id = Number(new URL(request.url).searchParams.get("id")) || 0;

  let pedido = admin.from("documentos_direccao").delete().eq("id", id);
  if (user.app_metadata?.esj_dp !== true) pedido = pedido.eq("estado", "por_assinar");
  const { data, error } = await pedido.select("id");
  if (error) return falha(error.message);
  if (!data?.length) return falha("Um documento publicado só é eliminado pelo Director Pedagógico", 403);
  return NextResponse.json({ ok: true });
}
