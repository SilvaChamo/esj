/** Contas com a hora de Maputo (UTC+2, sem hora de verão), sem dependências para se poderem testar. */
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

/** Hora e minuto (de Maputo) de um momento ISO. */
export const maputoHM = (iso: string): [number, number] => {
  const t = new Date(new Date(iso).getTime() + 2 * 3600_000);
  return [t.getUTCHours(), t.getUTCMinutes()];
};

/** Próxima vez, depois de `from` (ms), em que dá a hora e o minuto (de Maputo) num dos dias indicados. */
export function nextOccurrence(from: number, hour: number, minute: number, days: number[]): string {
  const base = new Date(from + 2 * 3600_000);
  for (let i = 0; i < 9; i++) {
    const wall = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + i, hour, minute));
    const ms = wall.getTime() - 2 * 3600_000;
    if (ms > from && days.includes(wall.getUTCDay())) return new Date(ms).toISOString();
  }
  return new Date(from + 86400_000).toISOString();
}
