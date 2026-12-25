// Ligação do correio de registo: confirma a conta e leva à página Entrar do mesmo site
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const token_hash = new URL(request.url).searchParams.get("token_hash") || "";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (token_hash && url && chave) {
    const supabase = createClient(url, chave, { auth: { persistSession: false } });
    const { error } = await supabase.auth.verifyOtp({ token_hash, type: "signup" });
    if (error) console.error("Conta não confirmada", error.message);
  }
  // Endereço relativo: atrás do proxy, request.url aponta para o servidor interno
  return new Response(null, { status: 303, headers: { Location: "/entrar" } });
}
