import { NextResponse } from "next/server";
import { cobrarMpesa } from "@/lib/mpesa";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const referencia = await cobrarMpesa(String(body?.telefone || ""));
  if (!referencia) return NextResponse.json({ error: "Indique um número M-Pesa válido (84 ou 85)" }, { status: 400 });
  return NextResponse.json({ referencia });
}
