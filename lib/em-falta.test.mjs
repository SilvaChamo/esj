// Correr: node --experimental-strip-types lib/em-falta.test.mjs
import assert from "node:assert/strict";
import { cadeirasConcluidas, cadeirasEmFalta } from "./em-falta.ts";

const nota = (cadeira_codigo, tipo_pauta, resultado, publicado = true) => ({
  numero_estudante: "1a", cadeira_codigo, cadeira_nome: cadeira_codigo, semestre: 1, tipo_pauta, resultado, publicado,
});
const r = cadeirasEmFalta([
  nota("A", "frequencia", "Reprovado"), nota("A", "exame_final", "Aprovado"),
  nota("B", "semestral", "Reprovado"),
  nota("C", "semestral", "Reprovado", false),
]);
assert.deepEqual(r.get("1A").map((c) => c.codigo), ["B"]);
assert.deepEqual(cadeirasConcluidas([nota("A", "frequencia", "Reprovado"), nota("A", "exame_final", "Aprovado")]).get("1A").map((c) => c.codigo), ["A"]);
console.log("em-falta: ok");
