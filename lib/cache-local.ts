/** Cópia do último resultado, para mostrar logo enquanto o pedido actualizado não chega (até 7 dias) */
const SETE_DIAS = 604800_000;

export function lerCache<T>(chave: string): T | null {
  try {
    const guardado = JSON.parse(localStorage.getItem(`esj:${chave}`) || "null");
    return guardado && Date.now() - guardado.em < SETE_DIAS ? (guardado.valor as T) : null;
  } catch {
    return null;
  }
}

export function gravarCache(chave: string, valor: unknown) {
  try {
    localStorage.setItem(`esj:${chave}`, JSON.stringify({ em: Date.now(), valor }));
  } catch {}
}

/** Apaga as cópias cujo nome começa assim (as pautas, ao terminar a sessão) */
export function apagarCache(prefixo: string) {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(`esj:${prefixo}`))
      .forEach((k) => localStorage.removeItem(k));
  } catch {}
}
