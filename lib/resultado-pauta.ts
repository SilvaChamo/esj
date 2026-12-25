import type { ResultadoNota } from "@/lib/notas-formula";
import { mediaFrequencia, type ModeloAvaliacao } from "@/lib/media-frequencia";

export type AvaliacaoResultado = {
  mf: number | null;
  mediaFinal: number | null;
  resultado: ResultadoNota;
  podeExame: boolean;
};

/**
 * Calcula a situação académica do estudante segundo o regulamento do ESJ:
 * - Média da frequência: testes 60%, trabalhos 40% (ver lib/media-frequencia)
 * - MF >= 14.0: DISPENSADO (sem exame)
 * - 10.0 <= MF < 14.0: ADMITIDO ao Exame
 * - 7.0 <= MF < 10.0: RECORRÊNCIA
 * - MF < 7.0: EXCLUÍDO
 * - Com Exame: Média Final = 50% MF + 50% Exame (Aprovado se MF >= 10 e Exame >= 10)
 */
export function calcularResultadoPauta(
  t1Str: string,
  t2Str: string,
  trStr: string,
  exStr: string,
  extra: { teste3?: string; teste4?: string; trabalho2?: string; trabalho3?: string; trabalho4?: string; avaliacao?: ModeloAvaliacao | null } = {}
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

  if (mf >= 10.0) {
    if (hasEx) {
      const exVal = nEx as number;
      const mediaFinal = Math.round((mf * 0.5 + exVal * 0.5) * 10) / 10;
      const pass = mediaFinal >= 10.0 && exVal >= 10.0;
      return {
        mf,
        mediaFinal,
        resultado: pass ? "Aprovado" : "Reprovado",
        podeExame: true,
      };
    }
    return {
      mf,
      mediaFinal: mf,
      resultado: "Admitido",
      podeExame: true,
    };
  }

  if (mf >= 7.0) {
    if (hasEx) {
      const exVal = nEx as number;
      const mediaFinal = Math.round((mf * 0.5 + exVal * 0.5) * 10) / 10;
      const pass = mediaFinal >= 10.0 && exVal >= 10.0;
      return {
        mf,
        mediaFinal,
        resultado: pass ? "Aprovado" : "Reprovado",
        podeExame: true,
      };
    }
    return {
      mf,
      mediaFinal: mf,
      resultado: "Recorrência",
      podeExame: true,
    };
  }

  return {
    mf,
    mediaFinal: mf,
    resultado: "Excluído",
    podeExame: false,
  };
}
