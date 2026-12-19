// Correr: node --experimental-strip-types lib/pauta-pdf.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { apelidoNome, pdfDaPauta } from "./pauta-pdf.ts";

assert.equal(apelidoNome("Dalva Mario Veloso"), "VELOSO, Dalva Mario");
const linhas = Array.from({ length: 80 }, (_, i) => ({ numeroEstudante: `2026${i}`, nomeEstudante: "Ana Conceição ☺", teste1: 12, mediaFinal: null, docenteNome: "Jeremias Moiane" }));
const c = { titulo: "Pauta Final", curso: "Jornalismo", cadeira: "Teste", ano: 3, semestre: 2, regime: "diurno", anoLectivo: "2026" };
const logo = readFileSync(new URL("../public/esj-logo-mark.png", import.meta.url));
const doc = await PDFDocument.load(await (await pdfDaPauta(c, linhas, logo)).arrayBuffer());
assert.equal(doc.getPageCount(), 3);
assert.ok(doc.getPage(0).getWidth() < doc.getPage(0).getHeight(), "ao alto");
console.log("pauta-pdf: ok");
