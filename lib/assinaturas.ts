import type { getSupabaseAdmin } from "@/lib/supabase-admin";
import { eDocente, rotuloAutorConta } from "@/lib/gestao-auth";

/**
 * Imagens de assinatura guardadas, separadas por papel (só `app_metadata`, que a pessoa não altera):
 * a do Director Pedagógico («Administrador» nas pautas) só vem de contas com esj_dp,
 * e a dos docentes só de contas docentes, pelo nome. Nome repetido entre docentes = sem imagem, nunca a de outro.
 */
type Imagens = { director: Map<string, string>; docente: Map<string, string>; directorUnico: string | null };
let guardadas: { quando: number; imagens: Imagens } | null = null;
/** Esquece as imagens em memória quando alguém guarda uma nova */
export const limparImagens = () => {
  guardadas = null;
};

export async function imagensPorRotulo(admin: NonNullable<ReturnType<typeof getSupabaseAdmin>>): Promise<Imagens> {
  // shortcut: cache de 5 minutos por processo (cada conta custa um pedido ao Supabase); guardar uma imagem limpa-a
  if (guardadas && Date.now() - guardadas.quando < 300_000) return guardadas.imagens;
  const director = new Map<string, string>();
  const docente = new Map<string, string>();
  const repetidos = new Set<string>();
  const dos = [] as string[];
  const { data } = await admin.from("assinaturas").select("user_id, imagem");
  for (const g of data ?? []) {
    const { data: conta } = await admin.auth.admin.getUserById(g.user_id);
    const rotulo = rotuloAutorConta(conta.user);
    if (!rotulo) continue;
    if (conta.user?.app_metadata?.esj_dp === true) {
      director.set(rotulo, g.imagem);
      dos.push(g.imagem);
    }
    else if (eDocente(conta.user)) {
      if (docente.has(rotulo)) repetidos.add(rotulo);
      docente.set(rotulo, g.imagem);
    }
  }
  repetidos.forEach((r) => docente.delete(r));
  // Só o Director aprova pautas: sem registo de quem aprovou, vale a imagem do único Director com assinatura
  const imagens = { director, docente, directorUnico: dos.length === 1 ? dos[0] : null };
  guardadas = { quando: Date.now(), imagens };
  return imagens;
}
