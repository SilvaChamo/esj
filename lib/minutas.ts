// Minutas electrónicas: os campos de cada uma vêm das minutas em PDF da ESJ.
// Sem imports, para o teste (lib/minutas.test.mjs) correr directamente no Node.

export type Campo = {
  nome: string;
  rotulo: string;
  tipo?: "date" | "number" | "texto" | "select";
  opcoes?: string[];
};

export type Minuta = {
  slug: string;
  titulo: string;
  destinatario: string;
  campos: Campo[];
  anexo?: string;
  /** Candidatos e graduados também enviam: o n.º de estudante não é obrigatório. */
  semNumero?: boolean;
};

export const ESTADOS_MINUTA = ["Recebido", "Aprovado", "Recusado", "Em correcção"] as const;
export type EstadoMinuta = (typeof ESTADOS_MINUTA)[number];

export const ANEXO_MAX = 5 * 1024 * 1024;
export const ANEXO_TIPOS = ["application/pdf", "image/jpeg", "image/png"];

const DG = "Director Geral";
const DCP = "Directora Científico-Pedagógica";

const CURSOS = ["Jornalismo", "Publicidade e Marketing", "Relações Públicas", "Biblioteconomia e Documentação"];
const REGIMES = ["Laboral", "Pós-laboral"];

const curso = (nome: string, rotulo: string): Campo => ({ nome, rotulo, tipo: "select", opcoes: CURSOS });
const regime = (nome: string, rotulo: string): Campo => ({ nome, rotulo, tipo: "select", opcoes: REGIMES });
const efeitos: Campo = { nome: "efeitos", rotulo: "Para efeitos de" };
const motivo: Campo = { nome: "motivo", rotulo: "Motivo", tipo: "texto" };
const cadeira: Campo = { nome: "cadeira", rotulo: "Cadeira" };
const BI = "Cópia do B.I.";

/** Dados pessoais que todas as minutas pedem. */
export const COMUNS: Campo[] = [
  { nome: "dataNascimento", rotulo: "Data de nascimento", tipo: "date" },
  { nome: "estadoCivil", rotulo: "Estado civil", tipo: "select", opcoes: ["Solteiro(a)", "Casado(a)", "Divorciado(a)", "Viúvo(a)"] },
  { nome: "naturalidade", rotulo: "Naturalidade" },
  { nome: "distrito", rotulo: "Distrito" },
  { nome: "pai", rotulo: "Nome do pai" },
  { nome: "mae", rotulo: "Nome da mãe" },
  { nome: "bi", rotulo: "N.º do Bilhete de Identificação" },
  { nome: "biArquivo", rotulo: "Arquivo de identificação" },
  { nome: "contacto", rotulo: "Contacto" },
];

export const MINUTAS_ELECTRONICAS: Minuta[] = [
  { slug: "mudanca-de-curso", titulo: "Pedido de Mudança de curso", destinatario: DCP, campos: [curso("cursoPretendido", "Mudar para o curso de")] },
  { slug: "mudanca-de-regime", titulo: "Pedido de Mudança de regime", destinatario: DCP, campos: [regime("regimePretendido", "Mudar para o regime"), motivo] },
  { slug: "reingresso", titulo: "Pedido de Reingresso", destinatario: DCP, anexo: "Resposta de autorização da anulação da matrícula", campos: [{ nome: "anoTrancou", rotulo: "Ano em que trancou a matrícula", tipo: "number" }] },
  { slug: "declaracao-de-notas", titulo: "Pedido de Declaração de Notas", destinatario: DCP, campos: [efeitos] },
  { slug: "declaracao-de-frequencia", titulo: "Pedido de Declaração de frequência", destinatario: DCP, campos: [efeitos] },
  { slug: "certificado", titulo: "Pedido de Certificado", destinatario: DG, anexo: BI, campos: [] },
  { slug: "diploma", titulo: "Pedido de Diploma", destinatario: DG, anexo: BI, campos: [] },
  { slug: "anulacao-da-matricula", titulo: "Pedido de Anulação da Matrícula", destinatario: DCP, campos: [motivo] },
  {
    slug: "vaga-2a-licenciatura",
    titulo: "Pedido de Vaga 2ª Licenciatura",
    destinatario: DG,
    semNumero: true,
    campos: [
      { nome: "licenciadoEm", rotulo: "Licenciado em" },
      { nome: "universidade", rotulo: "Universidade" },
      { nome: "anoConclusao", rotulo: "Ano de conclusão", tipo: "number" },
      curso("cursoPretendido", "Vaga para o curso de"),
      { nome: "anoLectivo", rotulo: "Início no ano lectivo de", tipo: "number" },
      regime("regimePretendido", "Regime pretendido"),
    ],
  },
  {
    slug: "vaga",
    titulo: "Pedido de Vaga",
    destinatario: DCP,
    semNumero: true,
    campos: [
      { nome: "numeroCandidato", rotulo: "N.º de candidato" },
      curso("opcao1", "1ª opção"),
      curso("opcao2", "2ª opção"),
      regime("regimePretendido", "Regime pretendido"),
      curso("cursoPretendido", "Vaga para o curso de"),
    ],
  },
  { slug: "transferencia", titulo: "Pedido de Transferência", destinatario: DCP, campos: [{ nome: "destino", rotulo: "Transferência para" }] },
  { slug: "revisao-de-exame-especial", titulo: "Pedido de Revisão de Exame Especial", destinatario: DCP, campos: [cadeira] },
  {
    slug: "revisao-de-exame",
    titulo: "Pedido de Revisão de Exame",
    destinatario: DCP,
    semNumero: true,
    campos: [
      { nome: "tipoExame", rotulo: "Exame", tipo: "select", opcoes: ["Normal", "Recorrência", "Admissão"] },
      cadeira,
      { nome: "dataExame", rotulo: "Realizado no dia", tipo: "date" },
    ],
  },
  { slug: "plano-analitico", titulo: "Pedido de Plano Analítico", destinatario: DCP, campos: [] },
];

export const minutaPorSlug = (slug: string) => MINUTAS_ELECTRONICAS.find((m) => m.slug === slug);

export const numeroPedido = (id: number) => `MN-${String(id).padStart(3, "0")}`;

/** Confere o que veio do formulário. Só passam os campos da minuta, com o rótulo como chave. */
export function validarMinuta(
  m: Minuta,
  valor: (nome: string) => unknown,
): { dados: Record<string, string> } | { erro: string } {
  const dados: Record<string, string> = {};
  for (const c of [...COMUNS, ...m.campos]) {
    const v = String(valor(c.nome) ?? "").trim();
    if (!v) return { erro: `Preencha o campo «${c.rotulo}»` };
    if (v.length > (c.tipo === "texto" ? 2000 : 200)) return { erro: `O campo «${c.rotulo}» é demasiado longo` };
    if (c.opcoes && !c.opcoes.includes(v)) return { erro: `Escolha uma opção em «${c.rotulo}»` };
    dados[c.rotulo] = v;
  }
  return { dados };
}

/** Linha da tabela minutas_modelos: o que a secretaria criou ou alterou. */
export type LinhaMinuta = { slug: string; titulo: string; destinatario: string; campos: Campo[]; anexo: string | null; sem_numero: boolean };

/** As de origem, com as alterações por cima, e no fim as criadas pela secretaria. */
export function juntarMinutas(linhas: LinhaMinuta[]): Minuta[] {
  const porSlug = new Map(
    linhas.map((l) => [l.slug, { slug: l.slug, titulo: l.titulo, destinatario: l.destinatario, campos: l.campos, anexo: l.anexo || undefined, semNumero: l.sem_numero }]),
  );
  return [
    ...MINUTAS_ELECTRONICAS.map((m) => porSlug.get(m.slug) ?? m),
    ...[...porSlug.values()].filter((m) => !minutaPorSlug(m.slug)),
  ];
}
