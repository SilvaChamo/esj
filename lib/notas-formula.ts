import { mediaFrequencia, type ModeloAvaliacao } from "@/lib/media-frequencia";

/**
 * Regra real de avaliação da ESJ, confirmada a partir de documentos oficiais:
 * - Peso da Frequência: Testes 60% + Trabalhos 40% (ver lib/media-frequencia).
 * - Pautas de Exame e de Frequência reais: Frequência < 10 exclui sem exame;
 *   Frequência ≥ 14 dispensa de exame (Média Final = Frequência); entre 10 e
 *   13,9 o estudante é Admitido ao Exame Normal — Média Final = média(Frequência, Exame).
 *   O resultado que o docente e o estudante vêem sai de lib/resultado-pauta.ts.
 */

export const MEDIA_MINIMA = 10;
export const DISPENSA_MINIMA = 14;

export type EstadoFrequencia = "Incompleto" | "Excluído" | "Admitido" | "Dispensado";
export type ResultadoNota = "Aprovado" | "Em Frequência" | "Reprovado" | "Excluído" | "Dispensado" | "Admitido" | "Recorrência";

export type NotasEntrada = {
  teste1?: number | null;
  teste2?: number | null;
  teste3?: number | null;
  teste4?: number | null;
  trabalho1?: number | null;
  trabalho2?: number | null;
  trabalho3?: number | null;
  trabalho4?: number | null;
  avaliacao?: ModeloAvaliacao | null;
  participacao?: number | null;
  exameNormal?: number | null;
  exameRecorrencia?: number | null;
};

export function calcularFrequencia(
  input: NotasEntrada
): { notaFrequencia: number | null; estado: EstadoFrequencia } {
  const notaFrequencia = mediaFrequencia(
    [input.teste1, input.teste2, input.teste3, input.teste4],
    [input.trabalho1, input.trabalho2, input.trabalho3, input.trabalho4],
    input.avaliacao
  );
  if (notaFrequencia === null) return { notaFrequencia: null, estado: "Incompleto" };
  const estado: EstadoFrequencia =
    notaFrequencia < MEDIA_MINIMA
      ? "Excluído"
      : notaFrequencia >= DISPENSA_MINIMA
      ? "Dispensado"
      : "Admitido";
  return { notaFrequencia, estado };
}
