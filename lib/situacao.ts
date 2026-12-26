import { createBrowserSupabase } from "@/lib/supabase/browser";
import type { MatriculaEstado } from "@/lib/cms";
import { getCurriculoPorCurso, type RegimeCurso } from "@/lib/curriculo";
import { comCodigosActuais, listarCadeirasOverrides } from "@/lib/docencia-cadeiras";
import type { CursoDocenciaSlug } from "@/lib/docencia";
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
  /** Todas as cadeiras do curso, do 1º ao último ano, com o que há de cada uma */
  plano: CadeiraPlano[];
};

export type CadeiraPlano = CadeiraEmFalta & { ano: number; estado: "aprovada" | "falta" | "porfazer" };

/**
 * A situação lida do que há de cada estudante. «regularizado» (na base) é só o pagamento das propinas;
 * regularizado de facto é não faltar nada: propinas, cadeiras (o curso todo) e defesa.
 */
export function estadoReal(r: EstudanteSituacao) {
  const pago = r.regularizado;
  const cadeirasOk = r.plano.length > 0 && r.plano.every((c) => c.estado === "aprovada");
  const faltas = [!pago && "propinas", !cadeirasOk && "cadeiras", (r.defesa !== "defendeu" || !cadeirasOk) && "defesa"].filter(Boolean) as string[];
  const activo = r.matricula !== "trancado" && r.matricula !== "desistiu";
  // Só entra em «Falta defender» ou «Defenderam» quem não deve mais nada
  const defesa: Defesa = activo && pago && cadeirasOk ? (r.defesa ?? "") : "";
  const situacao = faltas.length ? `Falta ${faltas.join(", ").replace(/, ([^,]*)$/, " e $1")}` : "Regularizado";
  const ponto =
    r.matricula === "trancado" ? "Trancou"
    : r.matricula === "desistiu" ? "Desistiu"
    : defesa === "falta" ? "Falta defender"
    : defesa === "defendeu" ? "Defendeu"
    : "Activo";
  return { pago, cadeirasOk, activo, defesa, situacao, ponto, regular: !faltas.length };
}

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
  // A dívida calcula-se no servidor a partir dos pagamentos
  const lerDividas = async (): Promise<{ numero_estudante: string; regularizado: boolean }[]> => {
    const res = await fetch("/api/propinas?situacao=1", { cache: "no-store" });
    if (!res.ok) throw new Error("Não foi possível ler as propinas");
    return (await res.json()).situacoes;
  };
  const [dividas, turma, situacao, notas, { overrides }] = await Promise.all([
    lerDividas(),
    tudo("turma_estudantes", "numero_estudante, nome, curso, regime, ano"),
    tudo("situacao_estudante", "id, numero_estudante, nome, curso, regime, regularizado, observacao, matricula_estado"),
    tudo("estudantes_notas", "numero_estudante, cadeira_codigo, cadeira_nome, semestre, tipo_pauta, resultado, publicado"),
    listarCadeirasOverrides(),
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
    regularizado: false,
    matricula: "activo",
    observacao: "",
    registoId: null,
    emFalta: emFalta.get(chave(r.numero_estudante)) ?? [],
    concluidas: concluidas.get(chave(r.numero_estudante)) ?? [],
    plano: [],
  });
  for (const t of turma) lista.set(chave(t.numero_estudante), base(t));
  for (const s of situacao) {
    const n = chave(s.numero_estudante);
    lista.set(n, {
      ...(lista.get(n) ?? base(s)),
      matricula: s.matricula_estado || "activo",
      observacao: s.observacao || "",
      registoId: s.id,
    });
  }
  for (const d of dividas) {
    const r = lista.get(chave(d.numero_estudante));
    if (r) r.regularizado = d.regularizado;
  }
  if (defesas) {
    const porNumero = new Map(defesas.map((d) => [chave(d.numero_estudante), d.defesa || ""]));
    lista.forEach((r, n) => (r.defesa = porNumero.get(n) ?? ""));
  }
  const planos = new Map<string, ReturnType<typeof getCurriculoPorCurso>>();
  lista.forEach((r) => {
    const k = `${r.curso}|${r.regime}`;
    if (!planos.has(k))
      planos.set(k, r.curso ? comCodigosActuais(getCurriculoPorCurso(r.curso as CursoDocenciaSlug, r.regime as RegimeCurso) ?? [], overrides, r.curso) : []);
    r.plano = planos.get(k)!.map((c) => ({
      codigo: c.codigo,
      nome: c.nome,
      ano: c.ano,
      semestre: c.semestre,
      estado: r.concluidas.some((x) => x.codigo === c.codigo) ? "aprovada" : r.emFalta.some((x) => x.codigo === c.codigo) ? "falta" : "porfazer",
    }));
  });
  return Array.from(lista.values()).sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
}
