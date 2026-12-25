import type { SupabaseClient, User } from "@supabase/supabase-js";

/** Todas as contas do servidor, página a página (a lista vem em blocos). Mesma forma de `listUsers`. */
export async function todasContas(admin: SupabaseClient<any, any, any>) {
  const users: User[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return { data: { users }, error };
    users.push(...data.users);
    if (data.users.length < 1000) return { data: { users }, error: null };
  }
}
