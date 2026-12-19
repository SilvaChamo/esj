/**
 * Partilha pela Metricool (https://app.metricool.com/api): as redes ligadas lá recebem as notícias, sem chaves por rede.
 * A API da Metricool só existe nos planos Advanced e Custom.
 */
const API = 'https://app.metricool.com/api';
const TIMEZONE = 'Africa/Maputo';
/** Campo de `networksData` que a Metricool preenche quando a rede está ligada à marca. */
const FIELD = { facebook: 'facebookData', instagram: 'instagramData', linkedin: 'linkedinData', twitter: 'twitterData', threads: 'threadsData', bluesky: 'blueskyData' } as const;

export type MetricoolNetwork = keyof typeof FIELD;
export type MetricoolKeys = { token: string; userId: string; blogId: string };
export const METRICOOL_NETWORKS = Object.keys(FIELD) as MetricoolNetwork[];
export const isMetricoolNetwork = (n: string): n is MetricoolNetwork => Object.hasOwn(FIELD, n);

/** Definições guardadas: `off` lista as redes desligadas à mão; as ligadas na Metricool partilham sozinhas enquanto não estiverem aí. */
export type SettingsRow = { off?: string[]; [network: string]: unknown };
export const networkOn = (row: SettingsRow | null, connected: string[], network: string) =>
  row?.[network] === true || (connected.includes(network) && !row?.off?.includes(network));
export function changeSettings(row: SettingsRow, changes: Record<string, boolean>): SettingsRow {
  const off = new Set(row.off ?? []);
  for (const [network, on] of Object.entries(changes)) {
    if (on) off.delete(network);
    else off.add(network);
  }
  return { ...row, ...changes, off: [...off] };
}

async function call(k: MetricoolKeys, path: string, params: Record<string, string> = {}, body?: unknown): Promise<any> {
  const query = new URLSearchParams({ userId: k.userId, blogId: k.blogId, ...params });
  const res = await fetch(`${API}${path}?${query}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'X-Mc-Auth': k.token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(20_000),
    cache: 'no-store',
  });
  const text = await res.text();
  // O token nunca aparece nas mensagens de erro.
  if (!res.ok) throw new Error(`A Metricool recusou o pedido (${res.status}). ${text.split(k.token).join('***').slice(0, 200)}`.trim());
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Redes que a marca tem ligadas na Metricool. */
export async function metricoolConnected(k: MetricoolKeys): Promise<MetricoolNetwork[]> {
  const json = await call(k, '/v2/settings/brands');
  const list: any[] = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
  const brand = list.find((b) => String(b?.id) === k.blogId);
  if (!brand) throw new Error('A Metricool não encontrou a marca indicada (blogId).');
  return METRICOOL_NETWORKS.filter((n) => Boolean(brand.networksData?.[FIELD[n]]));
}

const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`);

/** Texto da publicação, dentro do limite de cada rede (no Instagram os links não funcionam). */
export function metricoolText(network: MetricoolNetwork, d: { title: string; summary: string; url: string }): string {
  if (network === 'instagram') return clip([d.title, d.summary, `Leia a notícia completa em ${new URL(d.url).host} (link no perfil).`].filter(Boolean).join('\n\n'), 2200);
  const limit = { facebook: 5000, linkedin: 3000, twitter: 280, threads: 500, bluesky: 300 }[network];
  // No X um link conta sempre como 23 caracteres.
  const room = limit - (network === 'twitter' ? 23 : d.url.length) - 2;
  return `${clip([d.title, d.summary].filter(Boolean).join('\n\n'), room)}\n\n${d.url}`;
}

/** Pedido de publicação imediata (a Metricool exige uma hora no futuro: dois minutos). */
export function scheduledPost(network: MetricoolNetwork, text: string, image: string, now = new Date()) {
  const dateTime = new Date(now.getTime() + 120_000).toLocaleString('sv-SE', { timeZone: TIMEZONE }).replace(' ', 'T');
  return {
    publicationDate: { dateTime, timezone: TIMEZONE },
    text,
    providers: [{ network }],
    media: [image],
    autoPublish: true,
    saveExternalMediaFiles: true,
    draft: false,
    shortener: false,
    ...(network === 'facebook' ? { facebookData: { type: 'POST' } } : {}),
    // Sem isto o Instagram pode ficar só como lembrete, para publicar à mão.
    ...(network === 'instagram' ? { instagramData: { autoPublish: true } } : {}),
  };
}

export async function metricoolPublish(k: MetricoolKeys, network: MetricoolNetwork, d: { title: string; summary: string; url: string; image: string }): Promise<string> {
  // A foto passa primeiro pela Metricool; se esse passo falhar, segue o endereço público.
  let image = d.image;
  try {
    const n = await call(k, '/actions/normalize/image/url', { url: d.image, detailedErrors: 'false' });
    const url = typeof n === 'string' ? n.trim() : (n?.url ?? n?.data);
    if (typeof url === 'string' && /^https?:\/\/\S+$/.test(url)) image = url;
  } catch {
    /* segue com o endereço público */
  }
  const r = await call(k, '/v2/scheduler/posts', {}, scheduledPost(network, metricoolText(network, d), image));
  return String(r?.data?.id ?? r?.id ?? '');
}
