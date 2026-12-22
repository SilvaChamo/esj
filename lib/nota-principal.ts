/** Com a frequência e as pautas finais em linhas separadas, fica uma linha por estudante e cadeira:
 *  a final já aprovada pelo DP (exame final antes da semestral); senão a de frequência. */
export function umaPorCadeira<T>(linhas: T[], chave: (l: T) => string, tipo: (l: T) => string, publicada: (l: T) => boolean): T[] {
  const peso = (l: T) => (publicada(l) && tipo(l) === "exame_final" ? 4 : publicada(l) && tipo(l) === "semestral" ? 3 : tipo(l) === "frequencia" ? 2 : 1);
  const escolhida = new Map<string, T>();
  for (const l of linhas) {
    const antes = escolhida.get(chave(l));
    if (!antes || peso(l) > peso(antes)) escolhida.set(chave(l), l);
  }
  return [...escolhida.values()];
}
