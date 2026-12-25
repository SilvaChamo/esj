import type { ModeloAvaliacao } from "@/lib/media-frequencia";
import { calcularResultadoPauta } from "@/lib/resultado-pauta";
import { umaPorCadeira } from "@/lib/nota-principal";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { isMissingTable } from "@/lib/cms";
import type { CursoDocenciaSlug } from "@/lib/docencia";
import type { RegimeCurso } from "@/lib/curriculo";
import { calcularFrequencia, type EstadoFrequencia, type ResultadoNota } from "@/lib/notas-formula";

export type { ResultadoNota } from "@/lib/notas-formula";

export type TipoPauta = "admissao" | "frequencia" | "semestral" | "exame_final";

export type NotaEstudante = {
  /** Turma do estudante dentro do curso (A, B…); vazio quando o curso só tem uma */
  turma?: string | null;
  id: string;
  estudanteId: string;
  numeroEstudante: string;
  nomeEstudante: string;
  curso: CursoDocenciaSlug;
  cadeiraCodigo: string;
  cadeiraNome: string;
  regime: RegimeCurso;
  ano: number;
  semestre: number;
  tipoPauta: TipoPauta;
  teste1: number | null;
  teste2: number | null;
  teste3?: number | null;
  teste4?: number | null;
  trabalho: number | null;
  trabalho2: number | null;
  trabalho3?: number | null;
  trabalho4?: number | null;
  avaliacao?: ModeloAvaliacao | null;
  participacao: number | null;
  exameNormal: number | null;
  exameRecorrencia: number | null;
  notaFrequencia: number | null;
  estadoFrequencia: EstadoFrequencia;
  mediaFinal: number | null;
  resultado: ResultadoNota;
  docenteNome: string | null;
  publicado: boolean;
  /** Devedor: a secretaria não o tem como regularizado, a turma não vê as notas dele. */
  bloqueado?: boolean;
  updatedAt: string;
};

type NotaRow = {
  turma?: string | null;
  id: string;
  estudante_id: string;
  numero_estudante: string;
  nome_estudante: string;
  curso: CursoDocenciaSlug;
  cadeira_codigo: string;
  cadeira_nome: string;
  regime: RegimeCurso;
  ano: number;
  semestre: number;
  tipo_pauta: TipoPauta;
  teste1: number | null;
  teste2: number | null;
  teste3?: number | null;
  teste4?: number | null;
  trabalho: number | null;
  trabalho2: number | null;
  trabalho3?: number | null;
  trabalho4?: number | null;
  avaliacao?: ModeloAvaliacao | null;
  participacao: number | null;
  exame_normal: number | null;
  exame_recorrencia: number | null;
  media_final: number | null;
  resultado: ResultadoNota;
  docente_nome: string | null;
  publicado: boolean;
  updated_at: string;
};

export function deLinha(row: NotaRow): NotaEstudante {
  const { notaFrequencia, estado } = calcularFrequencia({
    teste1: row.teste1,
    teste2: row.teste2,
    teste3: row.teste3,
    teste4: row.teste4,
    trabalho1: row.trabalho,
    trabalho2: row.trabalho2,
    trabalho3: row.trabalho3,
    trabalho4: row.trabalho4,
    avaliacao: row.avaliacao,
  });
  return {
    turma: row.turma ?? null,
    id: row.id,
    estudanteId: row.estudante_id,
    numeroEstudante: row.numero_estudante,
    nomeEstudante: row.nome_estudante,
    curso: row.curso,
    cadeiraCodigo: row.cadeira_codigo,
    cadeiraNome: row.cadeira_nome,
    regime: row.regime,
    ano: row.ano,
    semestre: row.semestre,
    tipoPauta: row.tipo_pauta,
    teste1: row.teste1,
    teste2: row.teste2,
    teste3: row.teste3,
    teste4: row.teste4,
    trabalho: row.trabalho,
    trabalho2: row.trabalho2,
    trabalho3: row.trabalho3,
    trabalho4: row.trabalho4,
    avaliacao: row.avaliacao,
    participacao: row.participacao,
    exameNormal: row.exame_normal,
    exameRecorrencia: row.exame_recorrencia,
    notaFrequencia,
    estadoFrequencia: estado,
    mediaFinal: row.media_final,
    resultado: row.resultado,
    docenteNome: row.docente_nome,
    publicado: row.publicado,
    updatedAt: row.updated_at,
  };
}

/**
 * O que o estudante pode ver no cartão da cadeira:
 * - frequência (testes/trabalhos/NF) sempre que o docente lançar;
 * - média final / resultado oficial só com pauta aprovada pelo DP (publicado).
 */
export function resumoNotaParaEstudante(nota: NotaEstudante | undefined) {
  if (!nota) {
    return {
      temLancamento: false,
      t1: null as number | null,
      t2: null as number | null,
      t3: null as number | null,
      t4: null as number | null,
      trabalho: null as number | null,
      trabalho2: null as number | null,
      trabalho3: null as number | null,
      trabalho4: null as number | null,
      avaliacao: null as ModeloAvaliacao | null,
      notaFrequencia: null as number | null,
      estadoFrequencia: null as NotaEstudante["estadoFrequencia"] | null,
      mediaFinal: null as number | null,
      resultado: null as NotaEstudante["resultado"] | null,
      pautaFinalAprovada: false,
    };
  }
  const pautaFinalAprovada = Boolean(nota.publicado);
  const texto = (n: number | null | undefined) => (n == null ? "" : String(n));
  return {
    temLancamento: true,
    t1: nota.teste1,
    t2: nota.teste2,
    t3: nota.teste3 ?? null,
    t4: nota.teste4 ?? null,
    trabalho: nota.trabalho,
    trabalho2: nota.trabalho2 ?? null,
    trabalho3: nota.trabalho3 ?? null,
    trabalho4: nota.trabalho4 ?? null,
    avaliacao: nota.avaliacao ?? null,
    notaFrequencia: nota.notaFrequencia,
    estadoFrequencia: nota.estadoFrequencia,
    mediaFinal: pautaFinalAprovada ? nota.mediaFinal : null,
    resultado: pautaFinalAprovada
      ? nota.resultado
      : // O mesmo resultado que o docente vê na pauta de frequência
        calcularResultadoPauta(texto(nota.teste1), texto(nota.teste2), texto(nota.trabalho), "", {
          teste3: texto(nota.teste3),
          teste4: texto(nota.teste4),
          trabalho2: texto(nota.trabalho2),
          trabalho3: texto(nota.trabalho3),
          trabalho4: texto(nota.trabalho4),
          avaliacao: nota.avaliacao,
        }).resultado,
    pautaFinalAprovada,
  };
}

/** Todas as notas já lançadas para o estudante autenticado. Devolve null se a tabela ainda não existir. */
export async function listarMinhasNotas(): Promise<NotaEstudante[] | null> {
  const supabase = createBrowserSupabase();
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id;
  if (!uid) return [];

  const { data, error } = await supabase
    .from("estudantes_notas")
    .select("*")
    .eq("estudante_id", uid);
  if (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
  return umaPorCadeira((data ?? []).map(deLinha), (n) => `${n.cadeiraCodigo}`, (n) => n.tipoPauta, (n) => n.publicado);
}

/** Pauta de uma cadeira para quem tem sessão (docente/secretaria/o próprio estudante). Devolve null se a tabela ainda não existir. */
export async function listarPautaCadeira(
  curso: CursoDocenciaSlug,
  cadeiraCodigo: string
): Promise<NotaEstudante[] | null> {
  const supabase = createBrowserSupabase();
  const { data, error } = await supabase
    .from("estudantes_notas")
    .select("*")
    .eq("curso", curso)
    .eq("cadeira_codigo", cadeiraCodigo)
    .order("nome_estudante", { ascending: true });
  if (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
  return (data ?? []).map(deLinha);
}

/**
 * Pauta final pública de uma cadeira (/pautas) — só cadeiras já publicadas
 * pelo registo académico. Funciona sem sessão iniciada (RLS pública filtra
 * por publicado = true).
 */
export async function listarPautaFinalPublica(
  curso: CursoDocenciaSlug,
  regime: RegimeCurso,
  cadeiraCodigo: string
): Promise<NotaEstudante[] | null> {
  const supabase = createBrowserSupabase();
  const { data, error } = await supabase
    .from("estudantes_notas")
    .select("*")
    .eq("curso", curso)
    .eq("regime", regime)
    .eq("cadeira_codigo", cadeiraCodigo)
    .eq("publicado", true)
    .order("nome_estudante", { ascending: true });
  if (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
  return (data ?? []).map(deLinha);
}

export type PautaResumo = {
  curso: string;
  regime: RegimeCurso;
  tipoPauta: TipoPauta;
  cadeiraCodigo: string;
  cadeiraNome: string;
  ano: number;
  semestre: number;
  total: number;
  publicadas: number;
  anoLectivo: string;
  /** Data da assinatura do Director Pedagógico (a mais recente das linhas) */
  assinadaEm: string | null;
};

/** Uma linha por curso, regime, tipo e cadeira, com o número de notas e de aprovadas. */
export async function listarTodasAsPautas(): Promise<PautaResumo[] | null> {
  const supabase = createBrowserSupabase();
  const porPauta = new Map<string, PautaResumo>();
  // O Supabase devolve no máximo 1000 linhas por pedido
  for (let de = 0; ; de += 1000) {
    const { data, error } = await supabase
      .from("estudantes_notas")
      .select("curso, regime, tipo_pauta, cadeira_codigo, cadeira_nome, ano, semestre, publicado, ano_lectivo, assinada_em")
      .order("id")
      .range(de, de + 999);
    if (error) {
      if (isMissingTable(error)) return null;
      throw error;
    }
    for (const row of data ?? []) {
      const chave = [row.ano_lectivo, row.curso, row.regime, row.tipo_pauta, row.cadeira_codigo].join("|");
      const pauta = porPauta.get(chave) ?? {
        curso: row.curso,
        regime: row.regime,
        tipoPauta: row.tipo_pauta,
        cadeiraCodigo: row.cadeira_codigo,
        cadeiraNome: row.cadeira_nome,
        ano: row.ano,
        semestre: row.semestre,
        total: 0,
        publicadas: 0,
        anoLectivo: row.ano_lectivo,
        assinadaEm: null,
      };
      pauta.total += 1;
      if (row.publicado) pauta.publicadas += 1;
      if (row.assinada_em && (!pauta.assinadaEm || row.assinada_em > pauta.assinadaEm)) pauta.assinadaEm = row.assinada_em;
      porPauta.set(chave, pauta);
    }
    if (!data || data.length < 1000) break;
  }
  return Array.from(porPauta.values()).sort(
    (a, b) => a.curso.localeCompare(b.curso) || a.cadeiraNome.localeCompare(b.cadeiraNome, "pt")
  );
}

/** As linhas de uma pauta (curso, regime, cadeira e tipo), por ordem de nome. */
export async function listarNotasDaPauta(p: PautaResumo): Promise<NotaEstudante[]> {
  const { data, error } = await createBrowserSupabase()
    .from("estudantes_notas")
    .select("*")
    .eq("curso", p.curso)
    .eq("regime", p.regime)
    .eq("tipo_pauta", p.tipoPauta)
    .eq("cadeira_codigo", p.cadeiraCodigo)
    .eq("ano_lectivo", p.anoLectivo)
    .order("nome_estudante", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(deLinha);
}
