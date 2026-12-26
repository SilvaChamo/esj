import assert from "node:assert/strict";
import { semestreDeCalendario, semestresEmDivida } from "./propinas.ts";

const r = (ano, semestre, estado = "pago") => ({ ano, semestre, estado });
const set = new Date("2026-09-10T10:00:00Z");
const jan = new Date("2027-01-10T10:00:00Z");

assert.deepEqual(semestreDeCalendario(jan), { anoLectivo: 2026, semestre: 2 });
assert.equal(semestresEmDivida(null, [], set), null);
assert.deepEqual(semestresEmDivida(2, [r(1, 1), r(2, 1), r(2, 2)], set), [{ ano: 1, semestre: 2 }]);
assert.deepEqual(semestresEmDivida(1, [r(1, 1)], new Date("2026-03-01T10:00:00Z")), []);
assert.deepEqual(semestresEmDivida(1, [r(1, 1), r(1, 2), r(3, 1, "falta")], jan), [{ ano: 3, semestre: 1 }]);
console.log("propinas: ok");
