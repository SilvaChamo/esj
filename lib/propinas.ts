/** Propinas por semestre: tipos, valores e factura (usado no servidor e no navegador). */
export type EstadoPropina = "pago" | "falta" | "analise" | "recusado" | "";

export type RegistoPropina = {
  ano: number;
  semestre: number;
  estado: EstadoPropina;
  valor: string;
  recibo: string;
  data: string;
  metodo?: "M-Pesa" | "Transferência bancária";
  /** Caminho no balde privado; só o servidor o escreve. */
  comprovativo?: string;
  /** Referência da transacção M-Pesa ou da transferência */
  referencia?: string;
  /** Número da factura gerada pelo sistema */
  factura?: string;
  confirmadoPor?: string;
  /** Número, transacção da Vodacom e momento do pagamento M-Pesa */
  telefone?: string;
  transaccao?: string;
  pagoEm?: string;
};

export type Semestre = { ano: number; semestre: number };

/** Calendário ESJ: 1º semestre de Fevereiro a Julho; 2º de Agosto a Janeiro (hora de Maputo). */
export function semestreDeCalendario(data = new Date()) {
  const [ano, mes] = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Maputo" }).format(data).split("-").map(Number);
  return { anoLectivo: mes === 1 ? ano - 1 : ano, semestre: mes >= 2 && mes <= 7 ? 1 : 2 };
}

/**
 * Semestres por pagar: todos até ao semestre actual do ano do estudante sem «pago», mesmo sem registo, mais os marcados
 * em falta, recusados ou em análise. Sem o ano do estudante não se sabe: devolve null.
 */
export function semestresEmDivida(anoCurso: number | null | undefined, registos: RegistoPropina[], data = new Date()): Semestre[] | null {
  if (!anoCurso) return null;
  const actual = semestreDeCalendario(data).semestre;
  const pago = (a: number, s: number) => registos.some((r) => r.ano === a && r.semestre === s && r.estado === "pago");
  const devidos: Semestre[] = [];
  for (let ano = 1; ano <= 6; ano++)
    for (let semestre = 1; semestre <= 2; semestre++) {
      const vencido = ano < anoCurso || (ano === anoCurso && semestre <= actual);
      const marcado = registos.some((r) => r.ano === ano && r.semestre === semestre && !["pago", ""].includes(r.estado));
      if (marcado || (vencido && !pago(ano, semestre))) devidos.push({ ano, semestre });
    }
  return devidos;
}

/**
 * Regularizado: tem ficha e não deve nenhum semestre. A dívida só sai pagando. Trancado ou desistiu só deve o que está
 * marcado; sem o ano do estudante vale o que a ficha diz.
 */
export function situacaoDePropinas(
  ficha: { regularizado: boolean; matricula_estado?: string | null } | undefined,
  anoCurso: number | null | undefined,
  registos: RegistoPropina[],
  data = new Date()
) {
  const parado = ficha?.matricula_estado === "trancado" || ficha?.matricula_estado === "desistiu";
  const emDivida = parado
    ? registos.filter((r) => ["falta", "recusado", "analise"].includes(r.estado)).map(({ ano, semestre }) => ({ ano, semestre }))
    : semestresEmDivida(anoCurso, registos, data);
  return { regularizado: !!ficha && (emDivida ? emDivida.length === 0 : ficha.regularizado), emDivida };
}

export const nomeSemestres = (lista: Semestre[]) => lista.map((s) => `${s.ano}º Ano ${s.semestre}º Semestre`).join(", ");

// shortcut: valores e conta inventados (os mesmos da pré-inscrição), trocar pelos reais da ESJ antes de cobrar a sério
export const PROPINA_SEMESTRAL = { diurno: 4500, "pos-laboral": 6000 } as const;
export const CONTA_BANCARIA = ["Banco: Millennium BIM", "Conta: 123456789", "NIB: 0001 0000 12345678901 54", "Titular: Escola Superior de Jornalismo"];

export const NOME_ESTADO: Record<EstadoPropina, string> = { pago: "Pago", falta: "Em falta", analise: "Em análise", recusado: "Recusado", "": "—" };

export const dataPt = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "—");

export async function descarregarFactura(r: RegistoPropina, estudante: { numero: string; nome: string }) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const pagina = doc.addPage([420, 595]);
  const [normal, negrito] = await Promise.all([doc.embedFont(StandardFonts.Helvetica), doc.embedFont(StandardFonts.HelveticaBold)]);
  let y = 540;
  const linha = (texto: string, tamanho = 11, fonte = normal, salto = 20) => {
    pagina.drawText(texto, { x: 40, y, size: tamanho, font: fonte, color: rgb(0.09, 0.16, 0.29) });
    y -= salto;
  };
  linha("Escola Superior de Jornalismo", 16, negrito, 28);
  linha(`Factura de pagamento ${r.factura}`, 13, negrito, 34);
  linha(`Estudante: ${estudante.nome}`);
  linha(`N.º de estudante: ${estudante.numero}`);
  linha(`Propina: ${r.ano}º ano, ${r.semestre}º semestre`);
  linha(`Forma de pagamento: ${r.metodo ?? "—"}`);
  if (r.referencia) linha(`${r.metodo === "M-Pesa" ? "Referência M-Pesa" : "Número da referência"}: ${r.referencia}`);
  linha(`Data: ${dataPt(r.data)}`, 11, normal, 34);
  linha(`Valor pago: ${r.valor}`, 14, negrito, 40);
  if (r.metodo === "M-Pesa") linha("Pagamento de demonstração, sem cobrança real", 9);
  const url = URL.createObjectURL(new Blob([(await doc.save()) as BlobPart], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${r.factura}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// shortcut: o M-Pesa das propinas é simulado e marcaria o semestre como pago sem cobrar; só no local até haver chaves da Vodacom
export const MPESA_PROPINAS = process.env.NODE_ENV !== "production";
