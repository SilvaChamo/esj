import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// shortcut: simulação sem cobrança; quando houver as chaves da Vodacom, a chamada C2B entra aqui
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const telefone = String(body?.telefone || "").replace(/\s/g, "");
  if (!/^(\+?258)?8[45]\d{7}$/.test(telefone)) {
    return NextResponse.json({ error: "Indique um número M-Pesa válido (84 ou 85)" }, { status: 400 });
  }
  // Tempo que o candidato levaria a escrever o PIN no telemóvel
  await new Promise((r) => setTimeout(r, 4000));
  return NextResponse.json({ referencia: `MP${Date.now().toString(36).toUpperCase()}` });
}
