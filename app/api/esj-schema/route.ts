import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { eSuperAdmin } from "@/lib/gestao-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  // O guião leva a lista da turma: só a administração o pode ler.
  const sessao = createServerSupabase();
  const user = sessao ? (await sessao.auth.getUser()).data.user : null;
  if (!user || !eSuperAdmin(user)) {
    return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
  }
  const sql = await readFile(path.join(process.cwd(), "supabase", "contabo-esj.sql"), "utf8");
  return new NextResponse(sql, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
