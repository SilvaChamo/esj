import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { eContaDaEsj } from "@/lib/contas-esj";
import { gravarFoto, lerFoto } from "@/lib/foto-perfil-servidor";

export const dynamic = "force-dynamic";

const erro = (error: string, status: number) => NextResponse.json({ error }, { status });

/** A foto do próprio utilizador. Fica em «esj_foto»: a conta é partilhada com outros sites e o «avatar_url» deles não se mexe. */
export async function POST(request: Request) {
  const user = (await createServerSupabase()!.auth.getUser()).data.user;
  if (!user || !eContaDaEsj(user)) return erro("Sessão expirada. Inicie sessão novamente.", 401);
  const foto = lerFoto((await request.json().catch(() => null))?.foto);
  if (!foto) return erro("Escolha uma imagem JPG, PNG ou WEBP.", 400);
  const admin = getSupabaseAdmin();
  if (!admin) return erro("Chave de serviço em falta no servidor", 503);
  try {
    const url = await gravarFoto(admin, foto);
    const { error } = await admin.auth.admin.updateUserById(user.id, { user_metadata: { esj_foto: url } });
    if (error) throw error;
    return NextResponse.json({ url });
  } catch {
    return erro("Não foi possível guardar a foto.", 500);
  }
}
