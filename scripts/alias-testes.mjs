// Para os testes: o Node não conhece o atalho «@/» do projecto
import { registerHooks } from "node:module";

const raiz = new URL("../", import.meta.url);
registerHooks({
  resolve(especificador, contexto, seguinte) {
    return especificador.startsWith("@/") ? seguinte(new URL(`${especificador.slice(2)}.ts`, raiz).href, contexto) : seguinte(especificador, contexto);
  },
});
