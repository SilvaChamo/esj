import type { SupabaseClient, User } from "@supabase/supabase-js";
import { eSuperAdmin } from "@/lib/gestao-auth";

/**
 * As contas de login são partilhadas por todos os sites do servidor. A ESJ
 * só mostra, altera ou apaga as que têm um papel ESJ em app_metadata.
 */
export function eContaEsj(u: User, papel?: "administrador" | "docente" | "estudante") {
  const actual = u.app_metadata?.esj_role;
  return papel ? actual === papel : Boolean(actual);
}

/**
 * A conta nasceu na ESJ (ou já tem papel nela): `app_metadata.sites` só o servidor escreve, nunca o utilizador.
 * Uma conta de outro site não abre nada na ESJ, nem o login.
 */
export function eContaDaEsj(u: User | null | undefined) {
  if (!u) return false;
  const sites = u.app_metadata?.sites;
  return (Array.isArray(sites) && sites.includes("esj")) || Boolean(u.app_metadata?.esj_role) || u.app_metadata?.esj_super === true || eSuperAdmin(u);
}

/** Só estas podem ser apagadas, ou ver e-mail e senha alterados, pela ESJ. */
export function criadaPelaEsj(u: User) {
  return u.app_metadata?.esj_criada === true;
}

/** Apaga a conta criada pela ESJ; a de outro site perde apenas o acesso à ESJ. */
export async function eliminarContaEsj(admin: SupabaseClient<any, any, any>, u: User) {
  if (criadaPelaEsj(u)) return admin.auth.admin.deleteUser(u.id);
  return admin.auth.admin.updateUserById(u.id, {
    app_metadata: { esj_role: null, esj_numero_estudante: null, esj_dp: null },
  });
}
