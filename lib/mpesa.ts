// shortcut: simulação sem cobrança; quando houver as chaves da Vodacom, a chamada C2B entra aqui
export async function cobrarMpesa(telefone: string): Promise<string | null> {
  if (!/^(\+?258)?8[45]\d{7}$/.test(telefone.replace(/\s/g, ""))) return null;
  // Tempo que o pagador levaria a escrever o PIN no telemóvel
  await new Promise((r) => setTimeout(r, 4000));
  return `MP${Date.now().toString(36).toUpperCase()}`;
}
