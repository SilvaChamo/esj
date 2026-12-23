// Ciclo da pauta/resultados publicados. Passa a 2027 quando houver notas dos exames de 2027.
export const ANO_LECTIVO = "2026";
// Ciclo para o qual o boletim está aberto.
export const ANO_INSCRICOES = "2027";

export const NIVEIS = ["Licenciatura", "Pós-Graduação"] as const;
export const REGIMES = ["Diurno", "Pós-laboral"] as const;

export type Nivel = (typeof NIVEIS)[number];
export type Regime = (typeof REGIMES)[number];

export const REGIME_LABEL: Record<Regime, string> = {
  Diurno: "Laboral",
  "Pós-laboral": "Pós-laboral",
};

export type CursoAdmissao = {
  slug: string;
  nome: string;
  titulo: string;
};

const LICENCIATURAS: CursoAdmissao[] = [
  { slug: "jornalismo", nome: "Jornalismo", titulo: "Licenciatura em Jornalismo" },
  {
    slug: "publicidade-e-marketing",
    nome: "Publicidade e Marketing",
    titulo: "Licenciatura em Publicidade e Marketing",
  },
  {
    slug: "relacoes-publicas",
    nome: "Relações Públicas",
    titulo: "Licenciatura em Relações Públicas",
  },
  {
    slug: "biblioteconomia-e-documentacao",
    nome: "Biblioteconomia e Documentação",
    titulo: "Licenciatura em Biblioteconomia e Documentação",
  },
];

const POS_GRADUACOES: CursoAdmissao[] = LICENCIATURAS.map((c) => ({
  slug: c.slug,
  nome: c.nome,
  titulo: `Pós-Graduação em ${c.nome}`,
}));

export const CURSOS_POR_NIVEL: Record<Nivel, CursoAdmissao[]> = {
  Licenciatura: LICENCIATURAS,
  "Pós-Graduação": POS_GRADUACOES,
};

export const PESO_PORTUGUES = 0.5;
export const PESO_HISTORIA = 0.5;
// Admite-se directamente com média ≥ 14. Entre 10 e 13,9 fica em lista de
// suplentes — só passa a Admitido por repescagem, decidida pelo registo
// académico, nunca automaticamente. Abaixo de 10, não admitido.
export const MEDIA_ADMISSAO = 14;
export const MEDIA_MINIMA = 10;

export type FiltroAdmissao = {
  nivel: Nivel;
  regime: Regime;
  curso?: string;
};

export type FiltroLock = {
  nivel: boolean;
  regime: boolean;
  curso: boolean;
};

const NIVEL_SET = new Set<string>(NIVEIS);
const REGIME_SET = new Set<string>(REGIMES);

export function isNivel(value: string | null | undefined): value is Nivel {
  return Boolean(value && NIVEL_SET.has(value));
}

export function isRegime(value: string | null | undefined): value is Regime {
  return Boolean(value && REGIME_SET.has(value));
}

export function parseFiltroFromRecord(record: Record<string, string | string[] | undefined>) {
  const get = (key: string) => {
    const value = record[key];
    return Array.isArray(value) ? value[0] ?? null : value ?? null;
  };
  return parseFiltro({ get });
}

export function parseFiltro(input: {
  get: (key: string) => string | null;
}): { filtro: FiltroAdmissao; lock: FiltroLock } {
  const nivelRaw = input.get("nivel");
  const regimeRaw = input.get("regime");
  const cursoRaw = input.get("curso");
  return {
    filtro: {
      nivel: isNivel(nivelRaw) ? nivelRaw : "Licenciatura",
      regime: isRegime(regimeRaw) ? regimeRaw : "Diurno",
      curso: cursoRaw?.trim() || undefined,
    },
    lock: {
      nivel: isNivel(nivelRaw),
      regime: isRegime(regimeRaw),
      curso: Boolean(cursoRaw?.trim()),
    },
  };
}

export function filtroQuery(filtro: FiltroAdmissao) {
  const params = new URLSearchParams();
  params.set("nivel", filtro.nivel);
  params.set("regime", filtro.regime);
  if (filtro.curso) params.set("curso", filtro.curso);
  return params.toString();
}

export function cursosDoNivel(nivel: Nivel) {
  return CURSOS_POR_NIVEL[nivel];
}

export function cursoPorSlug(slug: string, nivel: Nivel) {
  return cursosDoNivel(nivel).find((c) => c.slug === slug) ?? null;
}

export function cursoPorTitulo(titulo: string) {
  return (
    LICENCIATURAS.find((c) => c.titulo === titulo) ??
    POS_GRADUACOES.find((c) => c.titulo === titulo) ??
    LICENCIATURAS.find((c) => c.nome === titulo) ??
    null
  );
}

/** Sigla curta do curso, para listas apertadas (ex.: coluna "Curso" das candidaturas). */
const CODIGO_POR_SLUG: Record<string, string> = {
  jornalismo: "JJ",
  "publicidade-e-marketing": "PM",
  "relacoes-publicas": "RP",
  "biblioteconomia-e-documentacao": "BD",
};

export function codigoCurso(tituloOuNome: string) {
  const curso = cursoPorTitulo(tituloOuNome);
  return (curso && CODIGO_POR_SLUG[curso.slug]) || tituloOuNome;
}

export function mediaFinal(notaPortugues: number, notaHistoria: number) {
  return (
    Math.round((notaPortugues * PESO_PORTUGUES + notaHistoria * PESO_HISTORIA) * 100) / 100
  );
}

export function classificacao(media: number): "Admitido" | "Suplente" | "Não admitido" {
  if (media >= MEDIA_ADMISSAO) return "Admitido";
  if (media >= MEDIA_MINIMA) return "Suplente";
  return "Não admitido";
}

/** Cores partilhadas para o badge de resultado, usadas na pauta pública e no painel. */
export function corResultado(resultado: "Admitido" | "Suplente" | "Não admitido") {
  if (resultado === "Admitido") return { texto: "text-leaf", fundo: "bg-leaf/10" };
  if (resultado === "Suplente") return { texto: "text-amber-600", fundo: "bg-amber-500/10" };
  return { texto: "text-crimson", fundo: "bg-crimson/10" };
}

export function formatNota(n: number) {
  return n.toLocaleString("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Separa um nome completo em apelido + resto do nome — última palavra é o
 * apelido, tudo antes é o "nome" (pode ter mais do que uma palavra, ex.:
 * "João Ernesto Bila" -> apelido "Bila", nome "João Ernesto"; nada se
 * perde). Regra única, partilhada por toda a parte que precisa de separar
 * nomes — pauta, candidaturas, lista de estudantes, situação dos
 * estudantes — para nunca haver duas versões a poderem divergir.
 */
export function separarNome(nomeCompleto: string): { apelido: string; nome: string } {
  const partes = nomeCompleto.trim().split(/\s+/).filter(Boolean);
  if (partes.length <= 1) return { apelido: partes[0] || "", nome: "" };
  return { apelido: partes[partes.length - 1], nome: partes.slice(0, -1).join(" ") };
}

export function tituloPauta() {
  return "Pauta de resultados de admissão";
}

/** «APELIDO, Nome», como na pauta em papel. */
export const apelidoNome = (nome: string) => {
  const partes = nome.trim().split(/\s+/);
  const apelido = partes.pop() ?? "";
  return partes.length ? `${apelido.toUpperCase()}, ${partes.join(" ")}` : apelido.toUpperCase();
};
