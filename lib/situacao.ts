import { createBrowserSupabase } from "@/lib/supabase/browser";
import type { MatriculaEstado } from "@/lib/cms";
import { cadeirasConcluidas, cadeirasEmFalta, type CadeiraEmFalta } from "@/lib/em-falta";

export type Defesa = "" | "falta" | "defendeu";

export type EstudanteSituacao = {
  numero: string;
  nome: string;
  curso: string;
  regime: string;
  ano: number | null;
  regularizado: boolean;
  matricula: MatriculaEstado;
  /** undefined = a base de dados ainda não tem a coluna. */
  defesa?: Defesa;
  observacao: string;
  /** Registo da secretaria em situacao_estudante, se houver. */
  registoId: string | null;
  emFalta: CadeiraEmFalta[];
  concluidas: CadeiraEmFalta[];
};

/** Todos os estudantes das turmas, com a situação da secretaria e as cadeiras concluídas e em falta. */
export async function listarSituacaoCompleta(): Promise<EstudanteSituacao[]> {
  const supabase = createBrowserSupabase();
  // O Supabase devolve no máximo 1000 linhas por pedido
  const tudo = async (tabela: string, colunas: string) => {
    const linhas: any[] = [];
    for (let de = 0; ; de += 1000) {
      const { data, error } = await supabase.from(tabela).select(colunas).order("id").range(de, de + 999);
      if (error) throw error;
      linhas.push(...(data ?? []));
      if ((data ?? []).length < 1000) return linhas;
    }
  };
  const [turma, situacao, notas] = await Promise.all([
    tudo("turma_estudantes", "numero_estudante, nome, curso, regime, ano"),
    tudo("situacao_estudante", "id, numero_estudante, nome, curso, regime, regularizado, observacao, matricula_estado"),
    tudo("estudantes_notas", "numero_estudante, cadeira_codigo, cadeira_nome, semestre, tipo_pauta, resultado, publicado"),
  ]);
  // À parte: se a coluna ainda não existir, o resto da lista continua a abrir
  const defesas = await tudo("situacao_estudante", "numero_estudante, defesa").catch(() => null);

  const chave = (n: string) => n.trim().toUpperCase();
  const emFalta = cadeirasEmFalta(notas);
  const concluidas = cadeirasConcluidas(notas);
  const lista = new Map<string, EstudanteSituacao>();
  const base = (r: any): EstudanteSituacao => ({
    numero: r.numero_estudante,
    nome: r.nome,
    curso: r.curso || "",
    regime: r.regime || "",
    ano: r.ano ?? null,
    regularizado: true,
    matricula: "activo",
    observacao: "",
    registoId: null,
    emFalta: emFalta.get(chave(r.numero_estudante)) ?? [],
    concluidas: concluidas.get(chave(r.numero_estudante)) ?? [],
  });
  for (const t of turma) lista.set(chave(t.numero_estudante), base(t));
  for (const s of situacao) {
    const n = chave(s.numero_estudante);
    lista.set(n, {
      ...(lista.get(n) ?? base(s)),
      regularizado: s.regularizado,
      matricula: s.matricula_estado || "activo",
      observacao: s.observacao || "",
      registoId: s.id,
    });
  }
  if (defesas) {
    const porNumero = new Map(defesas.map((d) => [chave(d.numero_estudante), d.defesa || ""]));
    lista.forEach((r, n) => (r.defesa = porNumero.get(n) ?? ""));
  }
  return Array.from(lista.values()).sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
}
