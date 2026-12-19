import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { enviarUmEmail, htmlInscricaoEvento } from "@/lib/email";

export const dynamic = "force-dynamic";

const TIPOS: Record<string, string> = {
  conferencia: "Conferência Internacional",
  semana: "Semana da Comunicação e Informação",
  coloquio: "Colóquios e Seminários",
};
const CATEGORIAS = ["Estudante ESJ", "Docente / Investigador", "Profissional dos Media", "Público Geral"];
const MODALIDADES = ["Presencial", "Online (Webinar)"];

const erro = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Inscrição pública num evento: grava para o painel e confirma por e-mail */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const texto = (v: unknown) => String(v ?? "").trim().slice(0, 200);
  const linha = {
    tipo: texto(body?.tipo),
    evento: texto(body?.evento),
    nome: texto(body?.nome),
    email: texto(body?.email).toLowerCase(),
    telefone: texto(body?.telefone),
    categoria: texto(body?.categoria),
    modalidade: texto(body?.modalidade),
  };
  if (!linha.evento || !linha.nome || !linha.telefone || !/^\S+@\S+\.\S+$/.test(linha.email)) {
    return erro("Preencha o nome, o e-mail e o contacto", 400);
  }
  if (!Object.hasOwn(TIPOS, linha.tipo) || !CATEGORIAS.includes(linha.categoria) || !MODALIDADES.includes(linha.modalidade)) {
    return erro("Inscrição inválida", 400);
  }

  const admin = getSupabaseAdmin();
  if (!admin) return erro("Não foi possível gravar a inscrição", 503);
  const { error } = await admin.from("inscricoes_eventos").insert(linha);
  // Repetida (mesmo evento e e-mail): já está gravada e não volta a enviar correio
  if (error?.code === "23505") return NextResponse.json({ ok: true, emailEnviado: false });
  if (error) {
    console.error("[eventos] inscrição falhou:", error.message);
    return erro("Não foi possível gravar a inscrição", 500);
  }

  // No máximo 3 confirmações por endereço e por dia: o formulário é público e não pode servir para encher caixas alheias
  const { count } = await admin
    .from("inscricoes_eventos")
    .select("id", { count: "exact", head: true })
    .eq("email", linha.email)
    .gte("created_at", new Date(Date.now() - 86_400_000).toISOString());

  let emailEnviado = false;
  if (count !== null && count <= 3) try {
    await enviarUmEmail(linha.email, "Inscrição recebida — ESJ", htmlInscricaoEvento(TIPOS[linha.tipo]));
    emailEnviado = true;
  } catch (e) {
    console.error("[eventos] e-mail de confirmação falhou:", e instanceof Error ? e.message : e);
  }
  return NextResponse.json({ ok: true, emailEnviado });
}
