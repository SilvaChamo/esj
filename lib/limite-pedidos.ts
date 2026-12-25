// shortcut: contador em memória (uma instância), 5 pedidos por hora e por chave; usar a base se houver mais instâncias
const pedidos = new Map<string, number[]>();

export function demasiados(chave: string) {
  const agora = Date.now();
  const recentes = (pedidos.get(chave) || []).filter((t) => agora - t < 3_600_000);
  recentes.push(agora);
  pedidos.set(chave, recentes);
  return recentes.length > 5;
}
