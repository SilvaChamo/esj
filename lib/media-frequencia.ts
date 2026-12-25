/**
 * Média da frequência: testes 60%, trabalhos 40%. O docente escolhe o tipo de avaliação:
 * básica (2 + 2), alargada (3 + 3), máxima (4 + 4), em que todas as notas entram na média,
 * ou recuperação (2 + 2, e o 3.º de cada entra no lugar da pior nota só se for melhor).
 */
type N = number | null | undefined;
export type ModeloAvaliacao = "basica" | "alargada" | "maxima" | "recuperacao";

export const MODELOS: Record<ModeloAvaliacao, { nome: string; colunas: number }> = {
  basica: { nome: "Avaliação básica", colunas: 2 },
  alargada: { nome: "Avaliação alargada", colunas: 3 },
  maxima: { nome: "Avaliação máxima", colunas: 4 },
  recuperacao: { nome: "Com recuperação", colunas: 3 },
};
export const eModelo = (v: unknown): v is ModeloAvaliacao => typeof v === "string" && Object.hasOwn(MODELOS, v);

const validas = (v: N[]) => v.filter((x): x is number => typeof x === "number" && Number.isFinite(x));

/** As notas (1.ª à 4.ª de um tipo) que entram na média. `minimo`: quantas normais se esperam. */
export function notasQueContam(v: N[], modelo?: ModeloAvaliacao | null, minimo = 0): number[] {
  const m = modelo ?? "basica";
  if (m !== "recuperacao") return validas(v.slice(0, MODELOS[m].colunas));
  const notas = validas(v.slice(0, 2));
  const [extra] = validas([v[2]]);
  if (extra === undefined) return notas;
  if (notas.length < Math.max(minimo, 1)) return [...notas, extra];
  const pior = notas.indexOf(Math.min(...notas));
  if (extra > notas[pior]) notas[pior] = extra;
  return notas;
}

const media = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

/** null enquanto não houver dois testes e um trabalho. */
export function mediaFrequencia(testes: N[], trabalhos: N[], modelo?: ModeloAvaliacao | null): number | null {
  const t = notasQueContam(testes, modelo, 2);
  const w = notasQueContam(trabalhos, modelo);
  if (t.length < 2 || !w.length) return null;
  return Math.round((media(t) * 0.6 + media(w) * 0.4) * 10 + 1e-9) / 10;
}
