import type { ResultadoNota } from "@/lib/notas-formula";
import { mediaFrequencia, type ModeloAvaliacao } from "@/lib/media-frequencia";

export type AvaliacaoResultado = {
  mf: number | null;
  mediaFinal: number | null;
  resultado: ResultadoNota;
  podeExame: boolean;
  podeRecorrencia?: boolean;
};

/**
 * Calcula a situação académica do estudante segundo o regulamento do ESJ:
 * - Média da frequência: testes 60%, trabalhos 40% (ver lib/media-frequencia)
 * - MF >= 14.0: DISPENSADO (sem exame)
 * - 10.0 <= MF < 14.0: ADMITIDO ao Exame
 * - Exame < 10: RECORRÊNCIA (média com a frequência; aprova com 10 ou mais)
 * - MF < 10.0: EXCLUÍDO
 * - Com Exame: Média Final = 50% MF + 50% Exame (Aprovado se MF >= 10 e Exame >= 10)
 */
export function calcularResultadoPauta(
  t1Str: string,
  t2Str: string,
  trStr: string,
  exStr: string,
  extra: { teste3?: string; teste4?: string; trabalho2?: string; trabalho3?: string; trabalho4?: string; avaliacao?: ModeloAvaliacao | null; recorrencia?: string } = {}
): AvaliacaoResultado {
  const num = (v: string) => (v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
  const nEx = num(exStr);
  const hasEx = nEx !== null;
  const mf = mediaFrequencia(
    [num(t1Str), num(t2Str), num(extra.teste3 ?? ""), num(extra.teste4 ?? "")],
    [num(trStr), num(extra.trabalho2 ?? ""), num(extra.trabalho3 ?? ""), num(extra.trabalho4 ?? "")],
    extra.avaliacao
  );

  if (mf === null) {
    return {
      mf: null,
      mediaFinal: null,
      resultado: "Em Frequência",
      podeExame: false,
    };
  }

  if (mf >= 14.0) {
    return {
      mf,
      mediaFinal: mf,
      resultado: "Dispensado",
      podeExame: false,
    };
  }

  // Só vai a exame quem tem frequência de 10 a 13,9; abaixo disso fica excluído
  if (mf < 10.0) {
    return { mf, mediaFinal: mf, resultado: "Excluído", podeExame: false };
  }

  if (!hasEx) {
    return { mf, mediaFinal: mf, resultado: "Admitido", podeExame: true };
  }

  const media = (nota: number) => Math.round((mf * 0.5 + nota * 0.5) * 10) / 10;
  const exVal = nEx as number;
  if (exVal >= 10.0) {
    return { mf, mediaFinal: media(exVal), resultado: "Aprovado", podeExame: true };
  }

  // Exame abaixo de 10: vai à recorrência
  const rec = num(extra.recorrencia ?? "");
  if (rec === null) {
    return { mf, mediaFinal: null, resultado: "Recorrência", podeExame: true, podeRecorrencia: true };
  }
  return { mf, mediaFinal: media(rec), resultado: rec >= 10.0 ? "Aprovado" : "Reprovado", podeExame: true, podeRecorrencia: true };
}
