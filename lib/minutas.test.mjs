// Correr: node --experimental-strip-types lib/minutas.test.mjs
import assert from "node:assert/strict";
import { COMUNS, MINUTAS_ELECTRONICAS, minutaPorSlug, numeroPedido, validarMinuta } from "./minutas.ts";

assert.equal(MINUTAS_ELECTRONICAS.length, 14);
assert.equal(new Set(MINUTAS_ELECTRONICAS.map((m) => m.slug)).size, 14);

const m = minutaPorSlug("mudanca-de-curso");
const bom = Object.fromEntries(COMUNS.map((c) => [c.nome, c.opcoes?.[0] ?? "x"]));
bom.cursoPretendido = "Jornalismo";
const ler = (o) => (n) => o[n];

assert.equal(validarMinuta(m, ler(bom)).dados["Mudar para o curso de"], "Jornalismo");
assert.match(validarMinuta(m, ler({ ...bom, bi: " " })).erro, /Bilhete/);
assert.match(validarMinuta(m, ler({ ...bom, cursoPretendido: "Direito" })).erro, /opção/);
assert.match(validarMinuta(m, ler({ ...bom, pai: "a".repeat(201) })).erro, /longo/);
assert.equal(validarMinuta(m, ler({ ...bom, intruso: "y" })).dados.intruso, undefined);
assert.equal(numeroPedido(7), "MN-007");
console.log("minutas: ok");
