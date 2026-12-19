import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { enviarDevidos } from "@/lib/newsletter";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Chamada pelo agendador do servidor com «Authorization: Bearer <CRON_SECRET>». Sem CRON_SECRET, fica desligada */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const sent = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const ok = Boolean(secret) && Buffer.byteLength(sent) === Buffer.byteLength(secret!) && timingSafeEqual(Buffer.from(sent), Buffer.from(secret!));
  if (!ok) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  try {
    return NextResponse.json(await enviarDevidos());
  } catch (e) {
    console.error("[newsletter] cron falhou:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Falhou" }, { status: 500 });
  }
}
