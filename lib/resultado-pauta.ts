import type { ResultadoNota } from "@/lib/notas-formula";

export type AvaliacaoResultado = {
  mf: number | null;
  mediaFinal: number | null;
  resultado: ResultadoNota;
  podeExame: boolean;
};

/**
 * Calcula a situação académica do estudante segundo o regulamento do ESJ:
 * - 3 notas de frequência (T1 30%, T2 30%, Trabalho 40%)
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
  exStr: string
): AvaliacaoResultado {
  const n1 = t1Str.trim() !== "" ? Number(t1Str) : null;
  const n2 = t2Str.trim() !== "" ? Number(t2Str) : null;
  const n3 = trStr.trim() !== "" ? Number(trStr) : null;
  const nEx = exStr.trim() !== "" ? Number(exStr) : null;

  const hasT1 = n1 !== null && !isNaN(n1) && Number.isFinite(n1);
  const hasT2 = n2 !== null && !isNaN(n2) && Number.isFinite(n2);
  const hasTr = n3 !== null && !isNaN(n3) && Number.isFinite(n3);
  const hasEx = nEx !== null && !isNaN(nEx) && Number.isFinite(nEx);

  if (!hasT1 || !hasT2 || !hasTr) {
    return {
      mf: null,
      mediaFinal: null,
      resultado: "Em Frequência",
      podeExame: false,
    };
  }

  const mf = Math.round(((n1 as number) * 0.3 + (n2 as number) * 0.3 + (n3 as number) * 0.4) * 10) / 10;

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
