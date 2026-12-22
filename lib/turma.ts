import { createBrowserSupabase } from "@/lib/supabase/browser";
import { isMissingTable } from "@/lib/cms";
import type { CursoDocenciaSlug } from "@/lib/docencia";
import type { RegimeCurso } from "@/lib/curriculo";

export type EstudanteTurma = {
  id: string;
  numeroEstudante: string;
  nome: string;
  curso?: CursoDocenciaSlug;
  regime?: RegimeCurso;
  ano?: number;
  turma?: string | null;
  /** Candidatura que deu origem à conta: liga às notas do exame de admissão */
  candidaturaProtocolo?: string | null;
};

/**
 * Dados da turma do estudante autenticado (curso, regime, ano) — alinhados
 * com o que a secretaria mantém em turma_estudantes.
 */
export async function obterMinhaTurma(
  numeroEstudante: string
): Promise<EstudanteTurma | null> {
  const num = numeroEstudante.trim();
  if (!num) return null;
  const supabase = createBrowserSupabase();
  const { data, error } = await supabase
    .from("turma_estudantes")
    .select("id, numero_estudante, nome, curso, regime, ano, candidatura_protocolo")
    .ilike("numero_estudante", num)
    .maybeSingle();
  if (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
  if (!data) return null;
  return {
    id: data.id,
    numeroEstudante: data.numero_estudante,
    nome: data.nome,
    curso: data.curso as CursoDocenciaSlug,
    regime: data.regime as RegimeCurso,
    ano: data.ano,
    candidaturaProtocolo: data.candidatura_protocolo,
  };
}

/**
 * Lista real dos estudantes de uma turma (curso + regime + ano) — vem da
 * pauta física da secretaria. Serve para o docente escolher directamente da
 * turma em vez de pesquisar às cegas. Devolve null se a tabela ainda não existir.
 */
export async function listarTurma(
  curso: CursoDocenciaSlug,
  regime: RegimeCurso,
  ano: number
): Promise<EstudanteTurma[] | null> {
  const supabase = createBrowserSupabase();
  const { data, error } = await supabase
    .from("turma_estudantes")
    .select("id, numero_estudante, nome, turma")
    .eq("curso", curso)
    .eq("regime", regime)
    .eq("ano", ano)
    .order("nome", { ascending: true });
  if (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
  return (data ?? []).map((r) => ({
    id: r.id,
    numeroEstudante: r.numero_estudante,
    nome: r.nome,
    turma: r.turma ?? null,
  }));
}

export type EstadoLigacao = "pendente" | "recusado" | "aprovado" | null;

/**
 * Pede a ligação da conta a um número de estudante (o auto-registo), para a
 * administração aprovar. Passa sempre por /api/registo-estudante (chave de
 * serviço). Devolve null sem sessão ou sem número: não bloqueia o registo.
 */
export async function pedirLigacaoTurma(input: {
  numeroEstudante: string;
  nome: string;
  curso: CursoDocenciaSlug;
  regime: RegimeCurso;
  ano: number;
}): Promise<EstadoLigacao> {
  if (!input.numeroEstudante.trim()) return null;
  try {
    const res = await fetch("/api/registo-estudante", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return res.ok ? (await res.json()).estado : null;
  } catch {
    return null;
  }
}

/** O mesmo, a partir do que ficou gravado no registo da conta. */
export async function pedirLigacaoDaConta(meta: Record<string, any>): Promise<EstadoLigacao> {
  return pedirLigacaoTurma({
    numeroEstudante: String(meta.numero_estudante || ""),
    nome: String(meta.full_name || meta.nome || ""),
    curso: meta.curso,
    regime: meta.regime,
    ano: Number(meta.ano) || 1,
  });
}

export const MAX_TURMA = 60;

/** A turma de cada estudante, pela ordem da lista. Mantém a registada (turma ou sala) se todos a têm
 *  e nenhuma passa de 60; senão reparte a lista por igual em turmas A, B, C… de 60 no máximo. */
export function repartirTurmas(registadas: (string | null | undefined)[]): string[] {
  const total = new Map<string, number>();
  for (const t of registadas) if (t) total.set(t, (total.get(t) ?? 0) + 1);
  if (registadas.every(Boolean) && [...total.values()].every((n) => n <= MAX_TURMA)) return registadas as string[];
  const tamanho = Math.ceil(registadas.length / Math.ceil(registadas.length / MAX_TURMA));
  return registadas.map((_, i) => String.fromCharCode(65 + Math.floor(i / tamanho)));
}
