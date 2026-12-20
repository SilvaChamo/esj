import type { User } from "@supabase/supabase-js";
import { createBrowserSupabase } from "@/lib/supabase/browser";

/** E-mails de super-admin (vírgula). Ex.: NEXT_PUBLIC_SUPER_ADMIN_EMAILS=admin@esj.ac.mz */
function emailsSuperAdmin(): string[] {
  const raw =
    process.env.NEXT_PUBLIC_SUPER_ADMIN_EMAILS ||
    process.env.SUPER_ADMIN_EMAILS ||
    "";
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Só app_metadata conta: user_metadata pode ser editado pelo próprio
 * utilizador (supabase.auth.updateUser), por isso nunca serve para dar
 * poderes. O papel é gravado por /api/administradores-contas (chave de
 * serviço) ou pela lista de e-mails confirmados em SUPER_ADMIN_EMAILS.
 */
export function eSuperAdmin(user: User | null | undefined): boolean {
  if (!user) return false;
  // «esj_role» e não «role»: as contas são partilhadas com outros sites.
  if (user.app_metadata?.esj_role === "administrador") return true;
  const email = (user.email || "").trim().toLowerCase();
  return Boolean(email && user.email_confirmed_at && emailsSuperAdmin().includes(email));
}

/** Super admin: o único que entra como outra conta. Só se dá à mão na base de dados, nenhuma rota o grava */
export const eDono = (user: User | null | undefined) => user?.app_metadata?.esj_super === true;

/** Conta de docente: acesso restrito à secção Docência (não ao painel de gestão). */
export function eDocente(user: User | null | undefined): boolean {
  if (!user) return false;
  return user.app_metadata?.esj_role === "docente";
}

/** Nome e apelido (nunca o rótulo Administrador). */
export function nomeDeUser(user: User | null | undefined): string | null {
  if (!user) return null;
  const meta = user.user_metadata || {};
  const completo = String(meta.full_name || meta.name || meta.nome || "").trim();
  if (completo) return completo;
  const local = (user.email || "").split("@")[0] || "";
  const partes = local.split(/[._\s-]+/).filter(Boolean);
  if (!partes.length) return user.email || null;
  return partes
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Rótulo automático para «Por: …» no painel.
 * Conta admin → «Administrador»; outras → nome e apelido.
 */
export function rotuloAutorConta(user: User | null | undefined): string | null {
  if (!user) return null;
  if (eSuperAdmin(user)) return "Administrador";
  return nomeDeUser(user);
}

export type GestorSessao = {
  id: string;
  email: string | null;
  nome: string | null;
  /** Texto para «Por: …» (Administrador ou nome). */
  autor: string | null;
  superAdmin: boolean;
  docente: boolean;
  /** Único que aprova pautas. */
  directorPedagogico: boolean;
};

export async function gestorSessao(): Promise<GestorSessao | null> {
  const supabase = createBrowserSupabase();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return null;
  return {
    id: user.id,
    email: user.email ?? null,
    nome: nomeDeUser(user),
    autor: rotuloAutorConta(user),
    superAdmin: eSuperAdmin(user),
    docente: eDocente(user),
    directorPedagogico: user.app_metadata?.esj_dp === true,
  };
}
