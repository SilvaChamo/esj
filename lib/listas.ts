// Historial das listas de estudantes (só no servidor): a lista de cada semestre vai sendo guardada e fica como está quando o semestre muda
import { db } from "@/lib/newsletter-armazem";
import { semestreDeCalendario } from "@/lib/propinas";
import type { calcularSituacoes } from "@/lib/divida";

export type LinhaLista = { numero: string; nome: string; curso: string; regime: string; ano: number | null; matricula: string; regularizado: boolean };

export async function guardarListaDoAno(situacoes: Awaited<ReturnType<typeof calcularSituacoes>>) {
  const turma: any[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await db().from("turma_estudantes").select("numero_estudante, nome, curso, regime, ano").order("id").range(de, de + 999);
    if (error) throw new Error(error.message);
    turma.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }
  // Turmas vazias não apagam o que já estava guardado
  if (!turma.length) return;
  const situacao = new Map(situacoes.map((s) => [s.numero_estudante, s]));
  const lista = new Map<string, LinhaLista>();
  for (const t of turma) {
    const numero = String(t.numero_estudante).trim().toUpperCase();
    if ((lista.get(numero)?.ano ?? 0) > (t.ano ?? 0)) continue;
    const s = situacao.get(numero);
    lista.set(numero, { numero, nome: t.nome, curso: t.curso || "", regime: t.regime || "", ano: t.ano ?? null, matricula: s?.matricula_estado || "activo", regularizado: !!s?.regularizado });
  }
  const { anoLectivo, semestre } = semestreDeCalendario();
  const { error } = await db().from("definicoes").upsert({ chave: `lista:${anoLectivo}:${semestre}`, valor: { linhas: Array.from(lista.values()) }, updated_at: new Date().toISOString() }, { onConflict: "chave" });
  if (error) throw new Error(error.message);
}
