// Quem deve propinas (só no servidor): calculado das turmas, das fichas e dos pagamentos, sem depender da marca gravada
import { db } from "@/lib/newsletter-armazem";
import { situacaoDePropinas, type RegistoPropina } from "@/lib/propinas";

/** O Supabase devolve no máximo 1000 linhas por pedido */
async function tudo(pedido: (de: number) => PromiseLike<{ data: any[] | null; error: { message: string } | null }>) {
  const linhas: any[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await pedido(de);
    if (error) throw new Error(error.message);
    linhas.push(...(data ?? []));
    if ((data ?? []).length < 1000) return linhas;
  }
}

export async function calcularSituacoes() {
  const [turma, fichas, pagamentos] = await Promise.all([
    tudo((de) => db().from("turma_estudantes").select("numero_estudante, ano").order("id").range(de, de + 999)),
    tudo((de) => db().from("situacao_estudante").select("numero_estudante, regularizado, matricula_estado").order("id").range(de, de + 999)),
    tudo((de) => db().from("definicoes").select("chave, valor").like("chave", "propinas:%").order("chave").range(de, de + 999)),
  ]);
  const chave = (n: string) => String(n).trim().toUpperCase();
  const anos = new Map<string, number>();
  for (const t of turma) anos.set(chave(t.numero_estudante), Math.max(anos.get(chave(t.numero_estudante)) ?? 0, Number(t.ano) || 0));
  const ficha = new Map(fichas.map((f) => [chave(f.numero_estudante), f]));
  const registos = new Map(pagamentos.map((p) => [chave(p.chave.slice("propinas:".length)), (p.valor?.registos ?? []) as RegistoPropina[]]));
  const numeros = new Set([...Array.from(anos.keys()), ...Array.from(ficha.keys())]);
  return Array.from(numeros).map((n) => ({
    numero_estudante: n,
    matricula_estado: (ficha.get(n)?.matricula_estado ?? null) as string | null,
    ...situacaoDePropinas(ficha.get(n), anos.get(n), registos.get(n) ?? []),
  }));
}
