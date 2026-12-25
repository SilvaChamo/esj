import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl, ESQUEMA } from "@/lib/supabase-env";

/** Quem está a pedir, confirmado na sessão; como outra conta, mostra também o super admin */
async function contaDaSessao(url: string): Promise<string> {
  try {
    const { cookies } = await import("next/headers");
    const jar = cookies();
    if (!jar.getAll().some((c) => c.name.startsWith("sb-"))) return "";
    const supabase = createServerClient(url, supabaseAnonKey(), { cookies: { getAll: () => jar.getAll(), setAll() {} } });
    const { data } = await supabase.auth.getUser();
    let conta = data.user?.email || "";
    const guardada = jar.get("esj-super")?.value;
    if (conta && guardada) {
      const dono = (await supabase.auth.getUser(JSON.parse(guardada).access_token)).data.user?.email;
      if (dono) conta = `${dono} (como ${conta})`;
    }
    return conta;
  } catch {
    return ""; // Fora de um pedido (tarefas automáticas)
  }
}

/** Junta a conta aos pedidos que gravam, para o registo de acções (supabase/registo-accoes.sql) */
function comConta(url: string, key: string): typeof fetch {
  let conta: Promise<string> | undefined;
  return async (input, init) => {
    const metodo = (init?.method || "GET").toUpperCase();
    if (metodo === "GET" || metodo === "HEAD") return fetch(input, init);
    const quem = await (conta ??= contaDaSessao(url));
    if (!quem) return fetch(input, init);
    const headers = new Headers(init?.headers);
    headers.set("x-esj-conta", quem);
    const resposta = await fetch(input, { ...init, headers });
    // As contas de acesso não passam pelas tabelas: registam-se aqui
    const caminho = String(input instanceof Request ? input.url : input);
    if (resposta.ok && caminho.includes("/auth/v1/admin/users")) await registarConta(url, key, quem, metodo, caminho, init?.body, resposta.clone());
    return resposta;
  };
}

async function registarConta(url: string, key: string, conta: string, metodo: string, caminho: string, corpo: unknown, resposta: Response) {
  try {
    const dados = await resposta.json().catch(() => null);
    const pedido = typeof corpo === "string" && corpo ? JSON.parse(corpo) : {};
    await fetch(`${url}/rest/v1/registo_accoes`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Content-Profile": ESQUEMA },
      body: JSON.stringify({
        conta,
        operacao: metodo === "POST" ? "INSERT" : metodo === "DELETE" ? "DELETE" : "UPDATE",
        tabela: "contas",
        registo: dados?.email || dados?.user?.email || pedido.email || caminho.split("/").pop(),
        // Só os nomes do que mudou: a senha nunca fica no registo
        alteracoes: metodo === "PUT" ? Object.fromEntries(Object.keys(pedido).map((k) => [k, null])) : null,
      }),
    });
  } catch {
    // O registo nunca impede a operação
  }
}

/**
 * Cliente com a service role key — só corre no servidor (API routes).
 * Nunca importar em código de cliente: a chave dá acesso total, sem RLS.
 */
export function getSupabaseAdmin() {
  const url = supabaseUrl();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  if (!url || !key) return null;
  return createClient(url, key, {
    db: { schema: ESQUEMA },
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: comConta(url, key) },
  });
}
