// Fim do prazo de pagamento das propinas: dia 15 de cada mês (hora de Maputo)
export const DIA_LIMITE_PROPINAS = 15;

export function diaDeMaputo(data = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Maputo", day: "numeric" }).format(data));
}

/** Laboral: o devedor só é bloqueado depois do dia 15; pós-laboral: logo que deve */
export const prazoPassou = (regime: string, data = new Date()) => regime === "pos-laboral" || diaDeMaputo(data) > DIA_LIMITE_PROPINAS;
