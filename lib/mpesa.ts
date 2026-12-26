import { randomBytes } from "node:crypto";
import { c2bSingleStagePay } from "@/lib/mpesa-client";

// shortcut: simulação sem cobrança; quando houver as chaves da Vodacom, a chamada C2B entra aqui
export async function cobrarMpesa(telefone: string): Promise<string | null> {
  if (!/^(\+?258)?8[45]\d{7}$/.test(telefone.replace(/\s/g, ""))) return null;
  // Tempo que o pagador levaria a escrever o PIN no telemóvel
  await new Promise((r) => setTimeout(r, 4000));
  return `MP${Date.now().toString(36).toUpperCase()}`;
}

/** Cobrança de uma propina: pela Vodacom quando há chaves no ambiente; sem elas, simulada. */
export async function cobrarPropina(telefone: string, valorMt: number): Promise<{ referencia: string; telefone: string } | { erro: string }> {
  const digitos = telefone.replace(/\D/g, "");
  const msisdn = digitos.length === 9 ? `258${digitos}` : digitos;
  if (!/^2588[45]\d{7}$/.test(msisdn)) return { erro: "Indique um número M-Pesa válido (ex.: 84 000 0000)" };
  if (!process.env.MPESA_API_KEY) return { referencia: (await cobrarMpesa(msisdn))!, telefone: msisdn };
  const r = await c2bSingleStagePay({
    msisdn,
    amountMt: valorMt,
    thirdPartyReference: randomBytes(10).toString("hex"),
    transactionReference: `ESJ${Date.now().toString().slice(-10)}`,
  });
  if (r.ok) return { referencia: r.transactionId || r.conversationId || "", telefone: msisdn };
  console.warn("[mpesa] propina não confirmada:", r.error);
  return { erro: "Não foi possível confirmar o pagamento no M-Pesa. O PIN escreve-se no telemóvel: confirme que o pedido chegou ao número indicado e tente outra vez" };
}
