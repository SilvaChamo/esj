import 'server-only';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { supabaseUrl } from '@/lib/supabase-env';
import { changeSettings, isMetricoolNetwork, metricoolConnected, metricoolPublish, networkOn, type MetricoolKeys, type MetricoolNetwork, type SettingsRow } from '@/lib/metricool';

/**
 * Partilha automática de notícias nas redes sociais: pelas redes ligadas na Metricool ou, em alternativa, directamente (Meta e LinkedIn).
 * O token e os IDs ficam só no servidor (cifrados na base de dados ou em variáveis de ambiente): nunca seguem para o navegador.
 */

export type Network = 'facebook' | 'reels' | 'instagram' | 'linkedin' | 'twitter' | 'threads' | 'bluesky';
export const NETWORKS: Network[] = ['facebook', 'reels', 'instagram', 'linkedin', 'twitter', 'threads', 'bluesky'];
export const NETWORK_LABEL: Record<Network, string> = { facebook: 'Facebook (Página)', reels: 'Facebook Reels', instagram: 'Instagram', linkedin: 'LinkedIn (Página)', twitter: 'X (Twitter)', threads: 'Threads', bluesky: 'Bluesky' };

/** ok = publicado; erro = falhou; ignorado = não se aplicava (ex.: Reel sem vídeo); ja = já tinha sido partilhado. */
export type NetworkResult = { network: Network; status: 'ok' | 'erro' | 'ignorado' | 'ja'; message: string; postId?: string };

export type SocialSettings = Record<Network, boolean>;
export type ShareRecord = Partial<Record<Network, { id: string; at: string }>>;

const SETTINGS_SLUG = 'social';
const SHARES_SLUG = 'social_partilhas';
const GRAPH_VERSION = process.env.META_GRAPH_VERSION || 'v23.0';

// Endereço público: a Meta vai lá buscar a fotografia, por isso nunca pode ser o endereço local
export const siteOrigin = () => (process.env.NEXT_PUBLIC_SITE_URL || 'https://esj.visualdesignmoz.com').replace(/\/$/, '');

function db() {
  const cliente = getSupabaseAdmin();
  if (!cliente) throw new Error('Base de dados sem chaves');
  return cliente;
}

/* ---------- Chaves (só servidor) ---------- */

/** Chaves das redes. Os segredos vão cifrados (AES-256-GCM) com uma chave que só o servidor tem. */
export type KeyName = 'metaPageId' | 'metaPageToken' | 'metaIgId' | 'linkedinOrgId' | 'linkedinToken' | 'metricoolToken' | 'metricoolUserId' | 'metricoolBlogId';
export const KEY_NAMES: KeyName[] = ['metaPageId', 'metaPageToken', 'metaIgId', 'linkedinOrgId', 'linkedinToken', 'metricoolToken', 'metricoolUserId', 'metricoolBlogId'];
const KEYS_SLUG = 'social_chaves';
const ENV_KEYS: Record<KeyName, string> = {
  metaPageId: 'META_PAGE_ID',
  metaPageToken: 'META_PAGE_ACCESS_TOKEN',
  metaIgId: 'META_IG_USER_ID',
  linkedinOrgId: 'LINKEDIN_ORGANIZATION_ID',
  linkedinToken: 'LINKEDIN_ACCESS_TOKEN',
  metricoolToken: 'METRICOOL_USER_TOKEN',
  metricoolUserId: 'METRICOOL_USER_ID',
  metricoolBlogId: 'METRICOOL_BLOG_ID',
};

function cipherKey() {
  const base = process.env.AUTH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base) throw new Error('AUTH_SECRET não está definido.');
  return createHash('sha256').update(`${base}|redes-sociais`).digest();
}
function encrypt(obj: unknown): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', cipherKey(), iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), ct].map((b) => b.toString('base64url')).join('.');
}
function decrypt<T>(blob: string): T | null {
  try {
    const [iv, tag, ct] = blob.split('.').map((x) => Buffer.from(x, 'base64url'));
    const d = createDecipheriv('aes-256-gcm', cipherKey(), iv);
    d.setAuthTag(tag);
    return JSON.parse(Buffer.concat([d.update(ct), d.final()]).toString('utf8')) as T;
  } catch {
    return null;
  }
}

let keysCache: { at: number; value: Record<KeyName, string> } | null = null;

/** Valores guardados no painel (têm prioridade) ou, se faltarem, os das variáveis de ambiente. */
export async function loadKeys(): Promise<Record<KeyName, string>> {
  if (keysCache && Date.now() - keysCache.at < 15_000) return keysCache.value;
  const row = await readRow<{ v?: string }>(KEYS_SLUG);
  const saved = (row?.v ? decrypt<Partial<Record<KeyName, string>>>(row.v) : null) ?? {};
  const value = Object.fromEntries(KEY_NAMES.map((k) => [k, (saved[k] || process.env[ENV_KEYS[k]] || '').trim()])) as Record<KeyName, string>;
  value.linkedinOrgId = value.linkedinOrgId.replace(/^urn:li:organization:/, '');
  keysCache = { at: Date.now(), value };
  return value;
}

/** Quais as chaves já definidas e de onde vêm (nunca os valores). */
export async function keysState(): Promise<Record<KeyName, 'painel' | 'servidor' | 'em-falta'>> {
  const row = await readRow<{ v?: string }>(KEYS_SLUG);
  const saved = (row?.v ? decrypt<Partial<Record<KeyName, string>>>(row.v) : null) ?? {};
  return Object.fromEntries(KEY_NAMES.map((k) => [k, saved[k] ? 'painel' : process.env[ENV_KEYS[k]] ? 'servidor' : 'em-falta'])) as Record<KeyName, 'painel' | 'servidor' | 'em-falta'>;
}

/** Guarda as chaves recebidas: texto vazio ou ausente mantém o valor actual; `null` apaga o valor guardado no painel. */
export async function saveKeys(input: Partial<Record<string, unknown>>) {
  const row = await readRow<{ v?: string }>(KEYS_SLUG);
  const saved = (row?.v ? decrypt<Partial<Record<KeyName, string>>>(row.v) : null) ?? {};
  for (const k of KEY_NAMES) {
    const v = input[k];
    if (v === null) delete saved[k];
    else if (typeof v === 'string' && v.trim()) {
      if (v.trim().length > 1000 || /\s/.test(v.trim())) throw new Error('Valor inválido: não pode ter espaços nem ser tão longo.');
      saved[k] = v.trim();
    }
  }
  await writeRow(KEYS_SLUG, { v: encrypt(saved) });
  keysCache = null;
}

let igCache: { key: string; id: string; at: number } | null = null;

/**
 * Chaves da Meta. O Instagram vem ligado à Página do Facebook: sem ID indicado, procura-se a conta Instagram Business
 * ligada à Página (a mesma ligação do Facebook serve para os dois).
 */
export async function metaKeys() {
  const k = await loadKeys();
  let igId = k.metaIgId;
  if (!igId && k.metaPageId && k.metaPageToken) {
    const key = `${k.metaPageId}|${k.metaPageToken}`;
    if (igCache?.key === key && Date.now() - igCache.at < 600_000 && igCache.id) igId = igCache.id;
    else {
      try {
        const r = await graphWith(k.metaPageToken, k.metaPageId, { fields: 'instagram_business_account' }, 'GET');
        igId = (r as { instagram_business_account?: { id?: string } }).instagram_business_account?.id || '';
        igCache = { key, id: igId, at: Date.now() };
      } catch {
        /* sem ligação à Meta: o erro aparece ao publicar ou na verificação da ligação */
      }
    }
  }
  return { pageId: k.metaPageId, token: k.metaPageToken, igId };
}

export async function linkedinKeys() {
  const k = await loadKeys();
  return { orgId: k.linkedinOrgId, token: k.linkedinToken };
}

/* ---------- Metricool ---------- */

export type MetricoolState = { configured: boolean; keys: MetricoolKeys; networks: MetricoolNetwork[]; error?: string; /** Desligada no painel: os dados ficam guardados, mas nada segue por lá. */ off?: boolean };
let mcCache: { id: string; at: number; value: Promise<MetricoolState> } | null = null;

/** Redes ligadas na Metricool, com guarda de 60 s (20 s se falhar); `fresh` pergunta de novo (quem acabou de ligar uma rede vê-a logo). */
export async function metricool(fresh = false): Promise<MetricoolState> {
  const k = await loadKeys();
  const keys = { token: k.metricoolToken, userId: k.metricoolUserId, blogId: k.metricoolBlogId };
  if (!keys.token || !keys.userId || !keys.blogId) return { configured: false, keys, networks: [] };
  if ((await readRow<SettingsRow>(SETTINGS_SLUG))?.semMetricool === true) return { configured: true, keys, networks: [], off: true };
  const id = `${keys.token}|${keys.userId}|${keys.blogId}`;
  if (!fresh && mcCache?.id === id && Date.now() - mcCache.at < 60_000) return mcCache.value;
  // Guarda o próprio pedido: quem chega ao mesmo tempo espera pela mesma resposta.
  const entry = { id, at: Date.now() } as NonNullable<typeof mcCache>;
  entry.value = metricoolConnected(keys).then(
    (networks): MetricoolState => ({ configured: true, keys, networks }),
    (e): MetricoolState => {
      entry.at -= 40_000;
      return { configured: true, keys, networks: [], error: e instanceof Error ? e.message : 'Sem resposta da Metricool.' };
    },
  );
  mcCache = entry;
  return entry.value;
}

/** Quais as redes por onde se pode publicar: ligadas na Metricool ou com chaves próprias (sem tocar na Meta). */
export async function configured(): Promise<Record<Network, boolean>> {
  const k = await loadKeys();
  const via = new Set<Network>((await metricool()).networks);
  const { metaPageId: pageId, metaPageToken: token, metaIgId: igId } = k;
  const page = Boolean(pageId && token);
  const li = await linkedinKeys();
  return {
    facebook: page || via.has('facebook'),
    reels: page,
    instagram: Boolean(token && (igId || pageId)) || via.has('instagram'),
    linkedin: Boolean(li.orgId && li.token) || via.has('linkedin'),
    twitter: via.has('twitter'),
    threads: via.has('threads'),
    bluesky: via.has('bluesky'),
  };
}

/* ---------- Definições (escolha das redes) e registo de partilhas, em esj.definicoes ---------- */

export async function readRow<T>(slug: string): Promise<T | null> {
  try {
    const { data, error } = await db().from('definicoes').select('valor').eq('chave', slug).maybeSingle();
    if (error) throw error;
    return (data?.valor as T) ?? null;
  } catch {
    return null;
  }
}

export async function writeRow(slug: string, valor: unknown) {
  const { error } = await db()
    .from('definicoes')
    .upsert({ chave: slug, valor, updated_at: new Date().toISOString() }, { onConflict: 'chave' });
  if (error) throw error;
}

export async function loadSettings(): Promise<SocialSettings> {
  const [row, mc] = await Promise.all([readRow<SettingsRow>(SETTINGS_SLUG), metricool()]);
  return Object.fromEntries(NETWORKS.map((n) => [n, networkOn(row, mc.networks, n)])) as SocialSettings;
}

export async function saveSettings(s: Partial<SocialSettings>) {
  const changes = Object.fromEntries(NETWORKS.flatMap((n) => (typeof s[n] === 'boolean' ? [[n, s[n] as boolean]] : [])));
  if (Object.keys(changes).length) await writeRow(SETTINGS_SLUG, changeSettings((await readRow<SettingsRow>(SETTINGS_SLUG)) ?? {}, changes));
  return loadSettings();
}

/** Liga ou desliga a partilha pela Metricool sem apagar os dados de ligação. */
export async function saveMetricool(on: boolean) {
  await writeRow(SETTINGS_SLUG, { ...((await readRow<SettingsRow>(SETTINGS_SLUG)) ?? {}), semMetricool: !on });
}

type SharesMap = Record<string, ShareRecord>;

/** Perfis (endereços públicos) das redes sociais que a ESJ usa: não são segredos, por isso ficam na base de dados. */
export const PROFILE_NETWORKS = ['facebook', 'instagram', 'linkedin', 'youtube', 'x', 'tiktok', 'whatsapp'] as const;
export type ProfileNetwork = (typeof PROFILE_NETWORKS)[number];
export type CustomNetwork = { id: string; name: string; url: string };
export type Profiles = Record<ProfileNetwork, string> & { custom: CustomNetwork[] };
const PROFILES_SLUG = 'social_perfis';
const HTTPS = /^https:\/\/[^\s]+$/i;

export async function loadProfiles(): Promise<Profiles> {
  const row = (await readRow<Partial<Profiles>>(PROFILES_SLUG)) ?? {};
  const base = Object.fromEntries(PROFILE_NETWORKS.map((n) => [n, typeof row[n] === 'string' ? (row[n] as string) : '']));
  const custom = Array.isArray(row.custom) ? row.custom.filter((c) => c && typeof c.name === 'string' && typeof c.url === 'string') : [];
  return { ...base, custom } as Profiles;
}

/** Há alguma rede definida no painel? (Se não, o site continua a mostrar as redes de origem.) */
export const hasAnyProfile = (p: Profiles) => p.custom.length > 0 || PROFILE_NETWORKS.some((n) => p[n]);

/** Valida (https, até 300 caracteres; vazio = rede não usada) e guarda os endereços recebidos. */
export async function saveProfiles(input: Partial<Record<string, unknown>>): Promise<Profiles> {
  const next = await loadProfiles();
  for (const n of PROFILE_NETWORKS) {
    if (input[n] === undefined) continue;
    const v = String(input[n] ?? '').trim();
    if (v && (v.length > 300 || !HTTPS.test(v))) throw new Error(`Endereço inválido em ${n}: tem de começar por https://`);
    next[n] = v;
  }
  // Redes acrescentadas à mão: nome e endereço https; a lista inteira substitui a anterior.
  if (Array.isArray(input.custom)) {
    const list: CustomNetwork[] = [];
    for (const c of input.custom.slice(0, 20) as Partial<CustomNetwork>[]) {
      const name = String(c?.name ?? '').trim().slice(0, 40);
      const url = String(c?.url ?? '').trim();
      if (!name && !url) continue;
      if (!name) throw new Error('Falta o nome de uma das redes acrescentadas.');
      if (url.length > 300 || !HTTPS.test(url)) throw new Error(`Endereço inválido em ${name}: tem de começar por https://`);
      list.push({ id: String(c?.id || Math.random().toString(36).slice(2, 10)).slice(0, 16), name, url });
    }
    next.custom = list;
  }
  await writeRow(PROFILES_SLUG, next);
  return next;
}

export async function loadShares(newsId: string): Promise<ShareRecord> {
  const all = (await readRow<SharesMap>(SHARES_SLUG)) ?? {};
  return all[newsId] ?? {};
}

async function rememberShare(newsId: string, network: Network, id: string) {
  const all = (await readRow<SharesMap>(SHARES_SLUG)) ?? {};
  all[newsId] = { ...all[newsId], [network]: { id, at: new Date().toISOString() } };
  // Guarda só as 500 notícias mais recentes (a linha não cresce sem fim).
  const keys = Object.keys(all);
  if (keys.length > 500) {
    for (const k of keys.sort((a, b) => latest(all[a]).localeCompare(latest(all[b]))).slice(0, keys.length - 500)) delete all[k];
  }
  await writeRow(SHARES_SLUG, all);
}
const latest = (r: ShareRecord) => Object.values(r).map((v) => v?.at ?? '').sort().pop() ?? '';

/* ---------- Graph API ---------- */

class GraphError extends Error {}

async function graphWith<T = Record<string, unknown>>(token: string, path: string, params: Record<string, string> = {}, method: 'GET' | 'POST' = 'POST'): Promise<T> {
  const body = new URLSearchParams({ ...params, access_token: token });
  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${path}`;
  const res = await fetch(method === 'GET' ? `${url}?${body}` : url, {
    method,
    ...(method === 'POST' ? { body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } } : {}),
    signal: AbortSignal.timeout(25_000),
    cache: 'no-store',
  });
  const json = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: number } } & T;
  if (!res.ok || json.error) {
    const msg = (json.error?.message || `Erro ${res.status} da Meta.`).split(token).join('***');
    throw new GraphError(json.error?.code === 190 ? `O token da Meta expirou ou é inválido (${msg})` : msg);
  }
  return json;
}

async function graph<T = Record<string, unknown>>(path: string, params: Record<string, string> = {}, method: 'GET' | 'POST' = 'POST'): Promise<T> {
  return graphWith<T>((await metaKeys()).token, path, params, method);
}

/** Chamada à API do LinkedIn (Página da empresa). O token nunca aparece nas mensagens de erro. */
async function linkedin(path: string, body?: unknown, method: 'GET' | 'POST' = 'POST'): Promise<Response> {
  const { token } = await linkedinKeys();
  const res = await fetch(`https://api.linkedin.com/rest/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'LinkedIn-Version': process.env.LINKEDIN_API_VERSION || '202506',
      'X-Restli-Protocol-Version': '2.0.0',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(25_000),
    cache: 'no-store',
  });
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { message?: string; status?: number };
    const msg = (j.message || `Erro ${res.status} do LinkedIn.`).split(token).join('***');
    throw new GraphError(res.status === 401 ? `O token do LinkedIn expirou ou é inválido (${msg})` : msg);
  }
  return res;
}

const errText = (e: unknown) => (e instanceof Error ? e.message : 'Erro desconhecido.');

export type ConnectionState = { network: 'facebook' | 'instagram' | 'linkedin'; state: 'ligado' | 'erro' | 'sem-chaves'; detail: string };

/** Estado da ligação a cada conta (pergunta à Meta o nome da Página e o utilizador do Instagram). */
export async function connectionStatus(): Promise<ConnectionState[]> {
  const { pageId, igId } = await metaKeys();
  const ok = await configured();
  const out: ConnectionState[] = [];
  const via = new Set<Network>((await metricool()).networks);
  const byMetricool = (network: ConnectionState['network']): ConnectionState => ({ network, state: 'ligado', detail: 'Pela Metricool.' });
  if (via.has('facebook')) out.push(byMetricool('facebook'));
  else if (!ok.facebook) out.push({ network: 'facebook', state: 'sem-chaves', detail: 'Faltam o ID e o token da Página.' });
  else {
    try {
      const p = await graph<{ name?: string }>(pageId, { fields: 'name' }, 'GET');
      out.push({ network: 'facebook', state: 'ligado', detail: `Página: ${p.name ?? pageId}` });
    } catch (e) {
      out.push({ network: 'facebook', state: 'erro', detail: errText(e) });
    }
  }
  if (via.has('instagram')) out.push(byMetricool('instagram'));
  else if (!ok.instagram) out.push({ network: 'instagram', state: 'sem-chaves', detail: 'Usa a ligação do Facebook: falta ligar a Página (ID e token).' });
  else if (!igId) out.push({ network: 'instagram', state: 'erro', detail: 'A Página do Facebook não tem nenhuma conta Instagram Business ligada. Ligue-a nas definições da Página.' });
  else {
    try {
      const u = await graph<{ username?: string }>(igId, { fields: 'username' }, 'GET');
      out.push({ network: 'instagram', state: 'ligado', detail: `Conta: @${u.username ?? igId}` });
    } catch (e) {
      out.push({ network: 'instagram', state: 'erro', detail: errText(e) });
    }
  }
  const li = await linkedinKeys();
  if (via.has('linkedin')) out.push(byMetricool('linkedin'));
  else if (!ok.linkedin) out.push({ network: 'linkedin', state: 'sem-chaves', detail: li.orgId ? 'Falta o token de acesso.' : li.token ? 'Falta o ID da Página.' : 'Faltam o ID da Página e o token de acesso.' });
  else {
    try {
      const r = await linkedin(`organizations/${li.orgId}`, undefined, 'GET');
      const name = (await r.json().catch(() => ({}))) as { localizedName?: string };
      out.push({ network: 'linkedin', state: 'ligado', detail: `Página: ${name.localizedName ?? li.orgId}` });
    } catch (e) {
      out.push({ network: 'linkedin', state: 'erro', detail: errText(e) });
    }
  }
  return out;
}

/* ---------- Conteúdo da notícia ---------- */

type NewsRow = { slug: string; title: string; excerpt: string | null; body: string[] | null; image: string | null; estado: string | null };

const plain = (h: string) =>
  h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`);

export async function loadNews(slug: string): Promise<NewsRow | null> {
  const { data } = await db().from('noticias').select('slug,title,excerpt,body,image,estado').eq('slug', slug).maybeSingle();
  return (data as NewsRow | null) ?? null;
}

/** Primeiro vídeo MP4 que a notícia tem no texto (é o que o Reel precisa; a plataforma não gera vídeo a partir de fotos). */
function videoOf(content: string): string | null {
  const m = /(?:src|href)=["']([^"']+\.mp4[^"']*)["']/i.exec(content) || /(https?:\/\/[^\s"'<>]+\.mp4[^\s"'<>]*)/i.exec(content);
  if (!m) return null;
  return m[1].startsWith('http') ? m[1] : `${siteOrigin()}${m[1].startsWith('/') ? '' : '/'}${m[1]}`;
}

async function describe(n: NewsRow) {
  const texto = (n.body ?? []).join(' ');
  const summary = plain(n.excerpt || '') || clip(plain(texto), 220);
  const image = new URL(n.image || '/studentes.jpg', `${siteOrigin()}/`).href;
  return { title: plain(n.title), summary, url: `${siteOrigin()}/noticias/${n.slug}`, image, video: videoOf(texto) };
}

/* ---------- Publicar em cada rede ---------- */

async function postFacebook(d: Awaited<ReturnType<typeof describe>>): Promise<string> {
  const { pageId } = await metaKeys();
  const message = [d.title, d.summary, d.url].filter(Boolean).join('\n\n');
  const r = await graph<{ post_id?: string; id?: string }>(`${pageId}/photos`, { url: d.image, message, published: 'true' });
  return r.post_id || r.id || '';
}

async function postReel(d: Awaited<ReturnType<typeof describe>>): Promise<string> {
  const { pageId, token } = await metaKeys();
  const start = await graph<{ video_id?: string; upload_url?: string }>(`${pageId}/video_reels`, { upload_phase: 'start' });
  if (!start.video_id || !start.upload_url) throw new GraphError('A Meta não iniciou o envio do Reel.');
  // O vídeo é buscado pela Meta no endereço público (não passa pelo nosso servidor).
  const up = await fetch(start.upload_url, { method: 'POST', headers: { Authorization: `OAuth ${token}`, file_url: d.video! }, signal: AbortSignal.timeout(40_000) });
  const upJson = (await up.json().catch(() => ({}))) as { success?: boolean; debug_info?: { message?: string } };
  if (!up.ok || upJson.success === false) throw new GraphError(upJson.debug_info?.message || 'A Meta não conseguiu ler o vídeo do Reel.');
  await graph(`${pageId}/video_reels`, {
    upload_phase: 'finish',
    video_id: start.video_id,
    video_state: 'PUBLISHED',
    description: [d.title, d.summary, d.url].filter(Boolean).join('\n\n'),
  });
  return start.video_id;
}

async function postInstagram(d: Awaited<ReturnType<typeof describe>>): Promise<string> {
  const { igId } = await metaKeys();
  // O Instagram não aceita links na legenda: título e resumo; o endereço fica no perfil.
  const caption = clip([d.title, d.summary, `Leia a notícia completa em ${new URL(siteOrigin()).host} (link no perfil).`].filter(Boolean).join('\n\n'), 2200);
  const container = await graph<{ id?: string }>(`${igId}/media`, { image_url: d.image, caption });
  if (!container.id) throw new GraphError('O Instagram não criou a publicação.');
  for (let i = 0; i < 10; i++) {
    const st = await graph<{ status_code?: string }>(container.id, { fields: 'status_code' }, 'GET');
    if (st.status_code === 'FINISHED') break;
    if (st.status_code === 'ERROR' || st.status_code === 'EXPIRED') throw new GraphError('O Instagram recusou a imagem (formato ou proporção).');
    await new Promise((r) => setTimeout(r, 2000));
  }
  const pub = await graph<{ id?: string }>(`${igId}/media_publish`, { creation_id: container.id });
  return pub.id || '';
}

// O servidor só vai buscar imagens ao próprio site ou ao armazenamento: um endereço qualquer daria acesso à rede interna
function imagemNossa(url: string) {
  const u = new URL(url);
  return u.protocol === 'https:' && [siteOrigin(), supabaseUrl()].some((base) => new URL(base).host === u.host);
}

async function postLinkedin(d: Awaited<ReturnType<typeof describe>>): Promise<string> {
  const { orgId, token } = await linkedinKeys();
  const owner = `urn:li:organization:${orgId}`;
  // Miniatura do cartão: se o envio da imagem falhar, publica na mesma, sem miniatura.
  let thumbnail: string | undefined;
  try {
    const init = await linkedin('images?action=initializeUpload', { initializeUploadRequest: { owner } });
    const { value } = (await init.json()) as { value?: { uploadUrl?: string; image?: string } };
    const img = imagemNossa(d.image) ? await fetch(d.image, { redirect: 'error', signal: AbortSignal.timeout(20_000) }) : null;
    if (value?.uploadUrl && value.image && img?.ok) {
      const up = await fetch(value.uploadUrl, { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/octet-stream' }, body: new Uint8Array(await img.arrayBuffer()), signal: AbortSignal.timeout(25_000) });
      if (up.ok) thumbnail = value.image;
    }
  } catch {
    /* sem miniatura */
  }
  const res = await linkedin('posts', {
    author: owner,
    commentary: [d.title, d.summary].filter(Boolean).join('\n\n').slice(0, 3000),
    visibility: 'PUBLIC',
    distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] },
    content: { article: { source: d.url, title: d.title.slice(0, 200), description: d.summary.slice(0, 300), ...(thumbnail ? { thumbnail } : {}) } },
    lifecycleState: 'PUBLISHED',
    isReshareDisabledByAuthor: false,
  });
  return res.headers.get('x-restli-id') || '';
}

/**
 * Partilha uma notícia já publicada nas redes pedidas. Cada rede é independente: se uma falha, as outras seguem
 * e o resultado de todas volta ao editor. Redes já partilhadas são saltadas (não duplica), salvo `force`.
 */
export async function shareNews(newsId: string, wanted: Network[], opts: { force?: boolean } = {}): Promise<NetworkResult[]> {
  const news = await loadNews(newsId);
  if (!news) return wanted.map((network) => ({ network, status: 'erro', message: 'Notícia não encontrada.' }));
  if ((news.estado ?? 'publicado') !== 'publicado') {
    return wanted.map((network) => ({ network, status: 'ignorado', message: 'A notícia não está publicada: só as publicadas seguem para as redes.' }));
  }
  const settings = await loadSettings();
  const ok = await configured();
  const done = await loadShares(newsId);
  const mc = await metricool();
  const d = await describe(news);
  const results: NetworkResult[] = [];

  for (const network of NETWORKS.filter((n) => wanted.includes(n))) {
    if (!ok[network]) {
      results.push({ network, status: 'erro', message: mc.error || 'Rede por ligar (Metricool ou chaves da rede).' });
      continue;
    }
    if (!settings[network]) {
      results.push({ network, status: 'ignorado', message: 'Rede desligada nas definições.' });
      continue;
    }
    if (done[network] && !opts.force) {
      results.push({ network, status: 'ja', message: 'Já foi partilhada: não se repete.', postId: done[network]!.id });
      continue;
    }
    if (network === 'reels' && !d.video) {
      results.push({ network, status: 'ignorado', message: 'Sem vídeo: o Reel precisa de um vídeo MP4 no texto da notícia (a foto sozinha não serve).' });
      continue;
    }
    try {
      const id = isMetricoolNetwork(network) && mc.networks.includes(network) ? await metricoolPublish(mc.keys, network, d)
        : network === 'facebook' ? await postFacebook(d) : network === 'reels' ? await postReel(d) : network === 'linkedin' ? await postLinkedin(d) : await postInstagram(d);
      try {
        await rememberShare(newsId, network, id || 'sem-id');
      } catch {
        /* publicou mas não ficou registado: pior caso, uma repetição na próxima edição */
      }
      results.push({ network, status: 'ok', message: 'Publicado.', postId: id });
    } catch (e) {
      results.push({ network, status: 'erro', message: errText(e) });
    }
  }
  return results;
}
