/**
 * A ESJ vive no esquema «esj» do Supabase partilhado. Fixo no código de
 * propósito: nunca pode cair no «public», que é de outros sites.
 */
export const ESQUEMA = "esj";

export function supabaseUrl() {
  return process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
}

export function supabaseAnonKey() {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    ""
  );
}

export function hasSupabaseEnv() {
  return Boolean(supabaseUrl() && supabaseAnonKey());
}
