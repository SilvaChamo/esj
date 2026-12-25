// Correr: npm test
import assert from "node:assert/strict";
import { calcularResultadoPauta } from "./resultado-pauta.ts";

const com = (nota, exame = "") => calcularResultadoPauta(nota, nota, nota, exame);

assert.equal(com("").resultado, "Em Frequência");
assert.equal(com("14").resultado, "Dispensado");
assert.equal(com("13.9").resultado, "Admitido");
assert.equal(com("10").resultado, "Admitido");
// Frequência abaixo de 10 não vai a exame
assert.equal(com("9.9").resultado, "Excluído");
assert.equal(com("9.9", "15").resultado, "Excluído");
assert.equal(com("12", "10").resultado, "Aprovado");
// Exame abaixo de 10 vai à recorrência
const rec = (recorrencia) => calcularResultadoPauta("12", "12", "12", "9.9", { recorrencia });
assert.equal(com("12", "9.9").resultado, "Recorrência");
assert.equal(com("12", "9.9").podeRecorrencia, true);
assert.equal(rec("14").resultado, "Aprovado");
assert.equal(rec("14").mediaFinal, 13);
assert.equal(rec("9.9").resultado, "Reprovado");
assert.equal(com("12", "14").mediaFinal, 13);
console.log("resultado-pauta: ok");
