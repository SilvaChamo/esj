// Correr: node --experimental-strip-types lib/pauta-pdf.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { apelidoNome, pdfDaPauta, pdfDoDocumento } from "./pauta-pdf.ts";

assert.equal(apelidoNome("Dalva Mario Veloso"), "VELOSO, Dalva Mario");
const linhas = Array.from({ length: 80 }, (_, i) => ({ numeroEstudante: `2026${i}`, nomeEstudante: "Ana Conceição ☺", teste1: 12, mediaFinal: null, docenteNome: "Jeremias Moiane" }));
const c = { titulo: "Pauta Final", curso: "Jornalismo", cadeira: "Teste", ano: 3, semestre: 2, regime: "diurno", anoLectivo: "2026" };
const logo = readFileSync(new URL("../public/esj-logo-mark.png", import.meta.url));
const doc = await PDFDocument.load(await (await pdfDaPauta(c, linhas, logo)).arrayBuffer());
assert.equal(doc.getPageCount(), 3);
assert.ok(doc.getPage(0).getWidth() < doc.getPage(0).getHeight(), "ao alto");
// Comunicado longo, com uma palavra maior do que a linha: várias páginas e a assinatura no fim
const assinatura = `data:image/png;base64,${logo.toString("base64")}`;
const comunicado = { tipo: "comunicado", titulo: "Aviso ☺", texto: `${"x".repeat(300)}\n${"Texto do comunicado. ".repeat(600)}`, nome: "Director", data: "2026-12-20", codigo: "ABC123", assinatura };
const outro = await PDFDocument.load(await pdfDoDocumento(comunicado, logo));
assert.ok(outro.getPageCount() > 1);
// Só electrónica, sem imagem
assert.ok((await pdfDoDocumento({ ...comunicado, texto: "Curto", assinatura: null }, logo)).length > 0);
console.log("pauta-pdf: ok");
