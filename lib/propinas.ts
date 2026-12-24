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
};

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
