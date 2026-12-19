import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { NotaEstudante } from "@/lib/notas";

// Segue o modelo em papel da ESJ (Direcção Científico e Pedagógica), em A4 ao alto.

export type CabecalhoPauta = {
  titulo: string;
  curso: string;
  cadeira: string;
  ano: number;
  semestre: number;
  regime: "diurno" | "pos-laboral";
  anoLectivo: string;
};

// A letra padrão do PDF só conhece Latin-1: o resto sai como «?» em vez de rebentar.
const limpo = (s: string) => s.replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D]/g, "?");

const nota = (n: number | null | undefined) => (n == null ? "" : String(Math.round(Number(n) * 10) / 10));

const media = (...v: (number | null | undefined)[]) => {
  const n = v.filter((x): x is number => x != null).map(Number);
  return n.length ? n.reduce((t, x) => t + x, 0) / n.length : null;
};

/** «APELIDO, Nome», como na pauta em papel. */
export const apelidoNome = (nome: string) => {
  const partes = nome.trim().split(/\s+/);
  const apelido = partes.pop() ?? "";
  return partes.length ? `${apelido.toUpperCase()}, ${partes.join(" ")}` : apelido.toUpperCase();
};

type Coluna = { titulo: string; largura: number; valor: (e: NotaEstudante, i: number) => string; centro?: boolean };

const colunas = (comExame: boolean): Coluna[] => {
  const n = (titulo: string, largura: number, valor: Coluna["valor"]): Coluna => ({ titulo, largura, valor, centro: true });
  return [
    n("Ord.", 22, (_, i) => String(i + 1)),
    { titulo: "N.º Reg.", largura: 60, valor: (e) => e.numeroEstudante },
    { titulo: "Nome completo", largura: comExame ? 132 : 160, valor: (e) => apelidoNome(e.nomeEstudante) },
    n("1º Trab.", 27, (e) => nota(e.trabalho)),
    n("2º Trab.", 27, (e) => nota(e.trabalho2)),
    n("Média", 27, (e) => nota(media(e.trabalho, e.trabalho2))),
    n("%", 16, () => ""),
    n("1ª Aval.", 29, (e) => nota(e.teste1)),
    n("2ª Aval.", 29, (e) => nota(e.teste2)),
    n("Média", 27, (e) => nota(media(e.teste1, e.teste2))),
    n("%", 16, () => ""),
    ...(comExame ? [n("Exame", 28, (e) => nota(e.exameRecorrencia ?? e.exameNormal))] : []),
    n("Média Final", 34, (e) => nota(e.mediaFinal)),
    { titulo: "Resultado", largura: 46, valor: (e) => e.resultado || "" },
    n("Obs.", 20, () => ""),
  ];
};

export async function pdfDaPauta(c: CabecalhoPauta, linhas: NotaEstudante[], logo?: ArrayBuffer): Promise<Blob> {
  const doc = await PDFDocument.create();
  const normal = await doc.embedFont(StandardFonts.TimesRoman);
  const forte = await doc.embedFont(StandardFonts.TimesRomanBold);
  const imagem = logo ? await doc.embedPng(logo) : null;
  const preto = rgb(0, 0, 0);
  const [largura, altura, passo] = [595.28, 841.89, 14];
  const cols = colunas(linhas.some((e) => e.exameNormal != null || e.exameRecorrencia != null));
  const total = cols.reduce((t, col) => t + col.largura, 0);
  const margem = (largura - total) / 2;
  const docente = linhas.find((e) => e.docenteNome)?.docenteNome ?? "";
  let pagina!: PDFPage;
  let y = 0;

  const escrever = (t: string, x: number, yy: number, tamanho: number, fonte: PDFFont = normal) =>
    pagina.drawText(limpo(t), { x, y: yy, size: tamanho, font: fonte, color: preto });
  const largo = (t: string, tamanho: number, fonte: PDFFont) => fonte.widthOfTextAtSize(limpo(t), tamanho);
  const centrado = (t: string, yy: number, tamanho: number, fonte: PDFFont = normal) =>
    escrever(t, (largura - largo(t, tamanho, fonte)) / 2, yy, tamanho, fonte);
  const risco = (x1: number, y1: number, x2: number, y2: number) =>
    pagina.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 0.5, color: preto });
  const sublinhado = (t: string, x: number, yy: number, tamanho: number, fonte: PDFFont) => {
    escrever(t, x, yy, tamanho, fonte);
    risco(x, yy - 2, x + largo(t, tamanho, fonte), yy - 2);
  };

  const celulas = (valores: string[], h: number, fonte: PDFFont, tamanho: number) => {
    let x = margem;
    cols.forEach((col, i) => {
      pagina.drawRectangle({ x, y: y - h, width: col.largura, height: h, borderColor: preto, borderWidth: 0.5 });
      let t = limpo(valores[i] ?? "");
      let s = tamanho;
      while (largo(t, s, fonte) > col.largura - 3 && s > 5.5) s -= 0.5;
      while (t.length > 1 && largo(t, s, fonte) > col.largura - 3) t = t.slice(0, -1);
      escrever(t, col.centro ? x + (col.largura - largo(t, s, fonte)) / 2 : x + 2, y - h / 2 - s / 3, s, fonte);
      x += col.largura;
    });
    y -= h;
  };

  const novaPagina = () => {
    pagina = doc.addPage([largura, altura]);
    y = altura - 30;
    if (imagem) {
      const { width, height } = imagem.scaleToFit(80, 48);
      pagina.drawImage(imagem, { x: (largura - width) / 2, y: y - height, width, height });
    }
    y -= 62;
    centrado("ESCOLA SUPERIOR DE JORNALISMO", y, 11);
    y -= 14;
    centrado("DIRECÇÃO CIENTÍFICO E PEDAGÓGICA", y, 12, forte);
    y -= 13;
    centrado("DEPARTAMENTO PEDAGÓGICO", y, 10, forte);
    y -= 14;
    const direita = largura - margem - 110;
    escrever(`ANO LECTIVO - ${c.anoLectivo}`, direita, y, 9);
    escrever(`${c.semestre === 2 ? "II" : "I"} - SEMESTRE`, direita + 20, y - 12, 9);
    sublinhado(c.regime === "diurno" ? "LABORAL" : "PÓS-LABORAL", direita + 25, y - 38, 9, normal);
    escrever("Curso:", margem, y - 6, 9);
    escrever(c.curso.toUpperCase(), margem + 30, y - 6, 9, forte);
    escrever("DISCIPLINA:", margem, y - 19, 9);
    escrever(c.cadeira, margem + 80, y - 19, 9, forte);
    escrever(`${c.ano}º ANO`, margem, y - 31, 9, forte);
    escrever("Docente:", margem, y - 43, 9, forte);
    sublinhado(docente, margem + 80, y - 43, 9, forte);
    const titulo = c.titulo.toUpperCase();
    sublinhado(titulo, (largura - largo(titulo, 10, forte)) / 2, y - 31, 10, forte);
    y -= 54;
    celulas(cols.map((col) => col.titulo), 22, forte, 8);
  };

  novaPagina();
  linhas.forEach((e, i) => {
    if (y - passo < 40) novaPagina();
    celulas(cols.map((col) => col.valor(e, i)), passo, normal, 8);
  });

  if (y < 110) novaPagina();
  const entrega = linhas.map((e) => e.updatedAt).filter(Boolean).sort().pop();
  escrever(`Data de entrega  ${entrega ? new Date(entrega).toLocaleDateString("pt-PT") : ""}`, margem + 90, y - 45, 9, forte);
  const assina = largura - margem - 170;
  escrever("Assinatura do Docente", assina + 40, y - 20, 9);
  risco(assina + 20, y - 40, assina + 150, y - 40);
  if (docente) escrever(docente, assina + 85 - largo(docente, 9, normal) / 2, y - 50, 9);
  escrever("Coordenação Pedagógica", assina + 35, y - 66, 9);
  risco(assina + 20, y - 86, assina + 150, y - 86);

  return new Blob([(await doc.save()) as BlobPart], { type: "application/pdf" });
}
