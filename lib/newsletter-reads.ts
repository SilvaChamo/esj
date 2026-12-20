import { gravar, ler } from '@/lib/newsletter-armazem';

/** Leituras das notícias que seguem na newsletter, por envio: quem leu (só um código por pessoa) e quantas vezes */
export type SendReads = { clicks: number; readers: string[]; bySlug: Record<string, { clicks: number; readers: string[] }> };
export type ReadsData = Record<string, SendReads>;

export const loadReads = async (): Promise<ReadsData> => (await ler<ReadsData>('newsletter_leituras')) ?? {};

const saveReads = (d: ReadsData) => gravar('newsletter_leituras', d);

/** Conta a abertura de uma notícia por esta pessoa neste envio (cada pessoa conta uma vez em `readers`). */
export async function recordRead(sendId: string, slug: string, who: string) {
  const d = await loadReads();
  const s = d[sendId] ?? { clicks: 0, readers: [], bySlug: {} };
  s.clicks += 1;
  if (!s.readers.includes(who)) s.readers.push(who);
  const n = s.bySlug[slug] ?? { clicks: 0, readers: [] };
  n.clicks += 1;
  if (!n.readers.includes(who)) n.readers.push(who);
  s.bySlug[slug] = n;
  d[sendId] = s;
  await saveReads(d);
}

export async function removeReads(sendId: string) {
  const d = await loadReads();
  if (!(sendId in d)) return;
  delete d[sendId];
  await saveReads(d);
}
