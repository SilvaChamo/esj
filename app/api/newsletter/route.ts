import { NextResponse } from "next/server";
import { pedirSuperAdmin } from "@/lib/gestao-api-auth";
import { agendar, alterar, apagarAgendamento, apagarEnvio, enviarAgora, mudarHora, resumo } from "@/lib/newsletter";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const semPermissao = () => NextResponse.json({ error: "Sem permissão" }, { status: 403 });
const falha = (e: unknown) => NextResponse.json({ error: e instanceof Error ? e.message : "Erro na newsletter" }, { status: 400 });

export async function GET() {
  if (!(await pedirSuperAdmin())) return semPermissao();
  try {
    return NextResponse.json(await resumo());
  } catch (e) {
    return falha(e);
  }
}

export async function POST(req: Request) {
  if (!(await pedirSuperAdmin())) return semPermissao();
  try {
    const b = await req.json();
    let result = "";
    if (b.accao === "enviar") result = await enviarAgora(b.id);
    else if (b.accao === "agendar") await agendar(String(b.at), b.name, b.days);
    else if (b.accao === "alterar") await alterar(b.id, b);
    else if (b.accao === "apagar-agenda") await apagarAgendamento(String(b.id));
    else if (b.accao === "apagar-envio") await apagarEnvio(String(b.at));
    else if (b.accao === "hora") await mudarHora(Number(b.hora), Number(b.minuto));
    else throw new Error("Pedido inválido");
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    return falha(e);
  }
}
