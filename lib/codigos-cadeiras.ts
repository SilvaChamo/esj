/** Códigos das cadeiras: iniciais do curso + número, sem repetições dentro do curso. */
const partes = (codigo: string) => /^([A-Z]+)(\d+)$/.exec(codigo);

export const iniciaisDoCodigo = (codigo: string) => partes(codigo)?.[1] ?? "";
const numero = (codigo: string) => Number(partes(codigo)?.[2] ?? 0);

/**
 * O código a propor para uma cadeira nova: a seguir à última do mesmo ano e
 * semestre. Num semestre ainda vazio segue o padrão ano-semestre-ordem (JJ421)
 * se o curso o usar; se não, o número a seguir ao maior do curso.
 */
export function proximoCodigo(
  doCurso: { codigo: string; ano: number; semestre: number }[],
  ano: number,
  semestre: number
): string {
  const iniciais = iniciaisDoCodigo(doCurso[0]?.codigo ?? "");
  const maior = (lista: typeof doCurso) => Math.max(0, ...lista.map((c) => numero(c.codigo)));
  const bloco = maior(doCurso.filter((c) => c.ano === ano && c.semestre === semestre));
  if (bloco) return iniciais + (bloco + 1);
  const porSemestre = doCurso.every((c) => Math.floor(numero(c.codigo) / 10) === c.ano * 10 + c.semestre);
  return iniciais + (porSemestre ? ano * 100 + semestre * 10 + 1 : maior(doCurso) + 1);
}

/**
 * O que avança um número para `codigo` ficar livre: só o bloco seguido a partir
 * dele (pára no primeiro número vago), do maior para o menor. `usados` são os
 * códigos de um só curso.
 */
export function empurrar(usados: string[], codigo: string): { antigo: string; novo: string }[] {
  const porNumero = new Map(usados.map((c) => [numero(c), c]));
  const mapa: { antigo: string; novo: string }[] = [];
  for (let n = numero(codigo); n > 0 && porNumero.has(n); n++) {
    const antigo = porNumero.get(n)!;
    mapa.unshift({ antigo, novo: iniciaisDoCodigo(antigo) + (n + 1) });
  }
  return mapa;
}
