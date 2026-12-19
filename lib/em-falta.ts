export type CadeiraEmFalta = { codigo: string; nome: string; semestre: number };

type Nota = {
  numero_estudante: string;
  cadeira_codigo: string;
  cadeira_nome: string;
  semestre: number;
  tipo_pauta: string;
  resultado: string;
  publicado: boolean;
};

// Entre as pautas da mesma cadeira, vale a mais avançada.
const PESO: Record<string, number> = { frequencia: 1, semestral: 2, exame_final: 3 };

/** Cadeiras reprovadas por estudante (número em maiúsculas), só com pautas já aprovadas. */
export const cadeirasEmFalta = (notas: Nota[]) => porResultado(notas, ["Reprovado", "Excluído"]);

/** Cadeiras já feitas, pela mesma regra. */
export const cadeirasConcluidas = (notas: Nota[]) => porResultado(notas, ["Aprovado", "Dispensado"]);

function porResultado(notas: Nota[], resultados: string[]) {
  const ultima = new Map<string, Nota>();
  for (const n of notas) {
    if (!n.publicado || !PESO[n.tipo_pauta]) continue;
    const k = `${n.numero_estudante.trim().toUpperCase()}|${n.cadeira_codigo}`;
    const antes = ultima.get(k);
    if (!antes || PESO[n.tipo_pauta] > PESO[antes.tipo_pauta]) ultima.set(k, n);
  }
  const porEstudante = new Map<string, CadeiraEmFalta[]>();
  for (const [k, n] of Array.from(ultima)) {
    if (!resultados.includes(n.resultado)) continue;
    const numero = k.split("|")[0];
    porEstudante.set(numero, [...(porEstudante.get(numero) ?? []), { codigo: n.cadeira_codigo, nome: n.cadeira_nome, semestre: n.semestre }]);
  }
  for (const lista of Array.from(porEstudante.values())) lista.sort((a, b) => a.semestre - b.semestre || a.nome.localeCompare(b.nome, "pt"));
  return porEstudante;
}
