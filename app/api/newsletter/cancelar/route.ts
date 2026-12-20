import { NextRequest, NextResponse } from "next/server";
import { validUnsubscribeToken } from "@/lib/newsletter";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

const pagina = (interior: string, status = 200) =>
  new NextResponse(`<!doctype html><html lang="pt"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Newsletter da ESJ</title><body style="font-family:Georgia,serif;color:#0C1D3B;text-align:center;padding:48px 16px">${interior}</body></html>`, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });

function dados(req: NextRequest) {
  const email = req.nextUrl.searchParams.get("e") || "";
  return email && validUnsubscribeToken(email, req.nextUrl.searchParams.get("t") || "") ? email : null;
}

// O GET só pergunta: há programas de correio que abrem as ligações sozinhos
export async function GET(req: NextRequest) {
  if (!dados(req)) return pagina("<p>Ligação inválida</p>", 400);
  return pagina('<p>Quer deixar de receber a newsletter da ESJ?</p><form method="post"><button style="padding:10px 18px;border:0;background:#159BDB;color:#fff;cursor:pointer">Cancelar subscrição</button></form>');
}

export async function POST(req: NextRequest) {
  const email = dados(req);
  if (!email) return pagina("<p>Ligação inválida</p>", 400);
  const admin = getSupabaseAdmin();
  const { error } = admin ? await admin.from("newsletter").delete().ilike("email", email.replace(/[\\%_]/g, "\\$&")) : { error: true };
  if (error) return pagina("<p>Não foi possível cancelar agora. Tente mais tarde</p>", 500);
  return pagina("<p>A subscrição foi cancelada</p>");
}
