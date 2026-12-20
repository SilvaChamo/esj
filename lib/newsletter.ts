import { createHmac, timingSafeEqual } from 'crypto';
import { emailProvider, emailsValidos, enviarUmEmail } from '@/lib/email';
import { siteOrigin } from '@/lib/social';
import { maputoHM, nextOccurrence } from '@/lib/hora-maputo';
import { AD_SLOTS, BRAND, DARK, EMAIL_WIDTH, GREEN, LEAD_IMAGE_HEIGHT, LIME, longDate } from '@/lib/newsletter-brand';
import { activeBySlot, loadAds, recordSent, type Ad } from '@/lib/newsletter-ads';
import { removeReads } from '@/lib/newsletter-reads';
import { db, gravar, ler } from '@/lib/newsletter-armazem';

/**
 * Newsletter da ESJ, copiada do sistema dos jornais. Fila: as notícias publicadas desde o último envio.
 * O envio do dia é às 20h de Maputo (agendador do servidor, ver app/api/cron)
 */
const SITE_URL = () => siteOrigin().replace(/\/$/, '');
const MAX_NEWS = 20;

export type Post = { slug: string; title: string; category: string; categorySlug: string; date: string; image: string; excerpt: string };

/** Notícias publicadas, as mais recentes primeiro */
export async function getAllPosts(): Promise<{ posts: Post[] }> {
  const { data, error } = await db()
    .from('noticias')
    .select('slug, title, excerpt, image, published_at, categorias')
    .or('estado.is.null,estado.eq.publicado')
    .lte('published_at', new Date().toISOString())
    .order('published_at', { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return {
    posts: (data ?? []).map((n) => ({ slug: n.slug, title: n.title, category: n.categorias?.[0] ?? '', categorySlug: '', date: n.published_at, image: n.image ?? '', excerpt: n.excerpt ?? '' })),
  };
}

const mailConfigured = () => Boolean(emailProvider());
const openMailer = () => ({
  send: (m: { to: string; subject: string; html: string; text: string; headers: Record<string, string> }) => enviarUmEmail(m.to, m.subject, m.html, { text: m.text, headers: m.headers }),
  close: () => {},
});

export type Subscriber = { id: string; email: string; created_at: string };
export type SendRecord = { at: string; recipients: number; sent: number; failed: number; news: number; /** Envio escolhido à mão ou agendado: as notícias que levou. */ slugs?: string[]; /** Anúncios que seguiram neste envio. */ ads?: string[]; /** As ligações deste envio contam leituras. */ tracked?: boolean };
export type NewsletterState = { lastSentAt?: string; history: SendRecord[] };

export async function loadState(): Promise<NewsletterState> {
  return (await ler<NewsletterState>('newsletter')) ?? { history: [] };
}

const saveState = (state: NewsletterState) => gravar('newsletter', state);

/** Tira um envio da lista de newsletters enviadas (não mexe na fila nem no último envio da fila diária). */
export async function removeSendRecord(at: string) {
  const state = await loadState();
  const history = state.history.filter((h) => h.at !== at);
  if (history.length === state.history.length) throw new Error('Envio não encontrado.');
  await saveState({ ...state, history });
  await removeReads(at).catch(() => {});
}

/** Todos os subscritores (a base devolve no máximo 1000 de cada vez). */
export async function listSubscribers(): Promise<Subscriber[]> {
  const all: Subscriber[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db()
      .from('newsletter')
      .select('id,email,created_at')
      .order('created_at', { ascending: false })
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    all.push(...((data ?? []) as Subscriber[]));
    if (!data || data.length < 1000) break;
  }
  return all;
}

/** Junta e-mails à lista (os repetidos ficam como estão). Devolve quantos eram novos. */
export async function addSubscribers(emails: string[]) {
  const unique = [...new Set(emails)];
  const existing = new Set((await listSubscribers()).map((s) => s.email));
  const fresh = unique.filter((e) => !existing.has(e));
  for (let i = 0; i < fresh.length; i += 500) {
    const { error } = await db()
      .from('newsletter')
      .upsert(fresh.slice(i, i + 500).map((email) => ({ email })), { onConflict: 'email', ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  return { added: fresh.length, duplicates: unique.length - fresh.length };
}

export async function removeSubscriber(match: { id?: string; email?: string }) {
  const q = db().from('newsletter').delete();
  const { error } = match.id ? await q.eq('id', match.id) : await q.eq('email', match.email ?? '');
  if (error) throw new Error(error.message);
}

/** A fila: notícias publicadas desde o último envio (sem envio anterior, as das últimas 24 h), as mais recentes primeiro. */
export async function getQueue(state?: NewsletterState): Promise<Post[]> {
  const st = state ?? (await loadState());
  const since = st.lastSentAt ? new Date(st.lastSentAt).getTime() : Date.now() - 24 * 3600 * 1000;
  const { posts } = await getAllPosts();
  // As notícias já enviadas à mão ou por agendamento depois do último envio não voltam a seguir na newsletter do dia.
  const already = new Set(st.history.filter((h) => h.slugs && new Date(h.at).getTime() > since).flatMap((h) => h.slugs!));
  // As notícias escolhidas para um envio agendado que ainda não saiu também ficam de fora: vão só na hora marcada, nunca nas 20h.
  // Um «a enviar» com mais de 2 h ficou preso (o servidor caiu a meio): deixa de reservar, para as notícias não se perderem.
  (await loadSchedules()).filter((s) => s.status === 'pending' || (s.status === 'sending' && Date.now() - new Date(s.at).getTime() < 2 * 3600_000)).forEach((s) => s.slugs.forEach((slug) => already.add(slug)));
  return posts
    .filter((p) => !already.has(p.slug) && new Date(p.date).getTime() > since && new Date(p.date).getTime() <= Date.now())
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, MAX_NEWS);
}

/** Ligação para cancelar a subscrição: o código só o servidor o sabe fazer (um e-mail não se cancela às cegas). */
const secret = () => {
  const s = process.env.AUTH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  // Sem segredo não há ligações assinadas: falha em vez de assinar com uma chave vazia (qualquer pessoa a poderia forjar).
  if (!s || s.length < 32) throw new Error('AUTH_SECRET não está definido.');
  return s;
};
export const unsubscribeToken = (email: string) => createHmac('sha256', secret()).update(`newsletter:${email}`).digest('hex').slice(0, 32);
export function validUnsubscribeToken(email: string, token: string) {
  try {
    const good = unsubscribeToken(email);
    return token.length === good.length && timingSafeEqual(Buffer.from(token), Buffer.from(good));
  } catch {
    return false;
  }
}
const unsubscribeUrl = (email: string) => `${SITE_URL()}/api/newsletter/cancelar?e=${encodeURIComponent(email)}&t=${unsubscribeToken(email)}`;

const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const abs = (url: string) => (!url ? '' : /^https?:\/\//.test(url) ? url : `${SITE_URL()}${url.startsWith('/') ? '' : '/'}${url}`);

/**
 * O e-mail: cabeçalho da empresa (símbolo, morada e contactos), a primeira notícia em destaque (foto grande, título e
 * «Ler mais») e as restantes em cards (foto à esquerda, categoria, título, descrição em 2 linhas, ou 3 com título curto, e data), com as cores e a letra do site
 * da Revista Terra. Tabelas e estilos em linha, para funcionar nos programas de e-mail.
 */
export function digestEmail(posts: Post[], email: string, ads: Record<string, Ad> = {}, sendId = '') {
  const day = new Date().toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Maputo' });
  const unsub = unsubscribeUrl(email);
  // Com `sendId`, a ligação passa pelo servidor (conta a leitura) e segue para a notícia.
  const link = (p: Post) =>
    sendId
      ? `${SITE_URL()}/api/newsletter/ler?s=${encodeURIComponent(sendId)}&n=${encodeURIComponent(p.slug)}&e=${encodeURIComponent(email)}&t=${unsubscribeToken(email)}`
      : `${SITE_URL()}/noticias/${p.slug}`;
  // Etiqueta como a do site: verde-lima com letras verde escuro, e abre a página da categoria.
  const tag = (p: Post) =>
    !p.category ? '' : `<a class="ec-c" href="${esc(`${SITE_URL()}/noticias`)}" style="display:inline-block;background:${LIME};color:${DARK};font-size:10px;line-height:1;font-weight:bold;padding:6px 9px;text-transform:uppercase;letter-spacing:.04em;text-decoration:none">${esc(p.category)}</a>`;
  const more = (p: Post) => `<a class="ec-b" href="${esc(link(p))}" style="display:inline-block;background:${GREEN};color:#ffffff;font-size:13px;text-decoration:none;padding:7px 20px;margin-top:12px">Ler mais</a>`;

  // Publicidade: só aparece onde há anúncio; o clique passa pelo servidor para ser contado e segue para o anunciante.
  const adUrl = (ad: Ad) => `${SITE_URL()}/api/newsletter/ad/${ad.id}?e=${encodeURIComponent(email)}&t=${unsubscribeToken(email)}`;
  const adRow = (position: string) =>
    AD_SLOTS.filter((x) => x.position === position)
      .map((x) => ({ ad: ads[x.key], h: x.h }))
      .filter((x) => x.ad)
      .slice(0, 1)
      .map(({ ad, h }) => `<tr><td style="padding:0 0 12px;line-height:0;font-size:0"><a href="${esc(adUrl(ad))}"><img src="${esc(abs(ad.image))}" alt="${esc(ad.advertiser)}" width="${EMAIL_WIDTH}" style="display:block;width:100%;max-width:${EMAIL_WIDTH}px;height:auto;max-height:${h}px;border:0"></a></td></tr>`)
      .join('');
  const headerAd = ads['cabecalho']
    ? `<td class="ec-hd ec-ad" width="242" valign="middle" style="width:242px;padding:10px 10px 10px 0;line-height:0;font-size:0"><a href="${esc(adUrl(ads['cabecalho']))}"><img src="${esc(abs(ads['cabecalho'].image))}" alt="${esc(ads['cabecalho'].advertiser)}" width="230" height="120" style="display:block;width:230px;max-width:100%;height:120px;border:0"></a></td>`
    : `<td class="ec-hd ec-ad" width="242" valign="middle" style="width:242px;padding:10px 10px 10px 0;line-height:0;font-size:0"><a href="${esc(SITE_URL())}/espacos-de-publicidade" style="display:block;width:230px;max-width:100%;height:120px;line-height:120px;background:#e4e6e8;color:#50575e;font-size:14px;text-align:center;text-decoration:none">Publicite aqui</a></td>`;

  const [lead, ...rest] = posts;
  const leadHtml = lead
    ? `<tr><td style="padding:0 0 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e3e3e3"><tr><td>
${lead.image ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="ec-leadimg" height="${LEAD_IMAGE_HEIGHT}" bgcolor="#e5e7e9" background="${esc(abs(lead.image))}" style="height:${LEAD_IMAGE_HEIGHT}px;padding:0;background-color:#e5e7e9;background-image:url('${esc(abs(lead.image))}');background-size:cover;background-position:center;line-height:0;font-size:0"><a href="${esc(link(lead))}" style="display:block;height:${LEAD_IMAGE_HEIGHT}px;line-height:${LEAD_IMAGE_HEIGHT}px;font-size:1px;text-decoration:none">&nbsp;</a></td></tr></table>` : ''}
<div class="ec-pad" style="padding:20px 24px 24px">
${tag(lead)}
<a class="ec-lt ec-t" href="${esc(link(lead))}" style="display:block;margin:10px 0 6px;font-size:26px;line-height:1.25;font-weight:bold;color:#1d2327;text-decoration:none">${esc(lead.title)}</a>
<div style="font-size:12px;color:${GREEN}">${esc(longDate(lead.date))}</div>
${lead.excerpt ? `<div style="margin-top:10px;font-size:14px;line-height:1.6;color:#50575e">${esc(lead.excerpt.slice(0, 280))}</div>` : ''}
${more(lead)}
</div></td></tr></table></td></tr>`
    : '';

  const mid = Math.ceil(rest.length / 2); // o anúncio «no meio» fica depois da notícia em destaque e de metade dos cartões
  // Título numa só linha: a descrição ganha uma terceira. shortcut: o e-mail não mede o texto, conta as letras (até 36 cabem numa linha no computador).
  const excerpt = (p: Post) => {
    const lines = p.title.length <= 36 ? 3 : 2;
    const max = lines * 55;
    const text = p.excerpt.length > max ? `${p.excerpt.slice(0, max).replace(/\s+\S*$/, '')}…` : p.excerpt;
    return `<div style="font-size:12px;line-height:18px;max-height:${lines * 18}px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:${lines};-webkit-box-orient:vertical;color:#50575e">${esc(text)}</div>`;
  };
  const card = rest
    .map(
      (p) => `<tr><td style="padding:0 0 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e3e3e3"><tr>
${p.image ? `<td class="ec-img" width="220" valign="top" background="${esc(abs(p.image))}" style="width:220px;padding:0;background-color:#e5e7e9;background-image:url('${esc(abs(p.image))}');background-size:cover;background-position:center"><a href="${esc(link(p))}" style="display:block;width:220px;max-width:100%;height:186px;font-size:1px;line-height:186px;text-decoration:none">&nbsp;</a></td>` : ''}
<td class="ec-txt" valign="top" style="padding:16px">
${tag(p)}
<a class="ec-ct ec-t" href="${esc(link(p))}" style="display:block;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-height:52px;margin:8px 0 4px;font-size:20px;line-height:1.3;font-weight:bold;color:#1d2327;text-decoration:none">${esc(p.title)}</a>
${p.excerpt ? excerpt(p) : ''}
<div style="margin-top:6px;font-size:11px;color:${GREEN}">${esc(longDate(p.date))}</div>
</td></tr></table></td></tr>`,
    );
  const cardsBefore = card.slice(0, mid).join('\n');
  const cardsAfter = card.slice(mid).join('\n');

  const html = `<!doctype html><html lang="pt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>.ec-t:hover{color:${GREEN}!important}.ec-b:hover{background:${DARK}!important}.ec-c:hover{filter:brightness(1.1)}@media only screen and (max-width:700px){.ec-hd{display:block!important;width:auto!important}.ec-hd2{padding:0 10px 14px!important}.ec-hd3{display:none!important}.ec-ft{display:block!important;width:100%!important;padding:0 0 10px!important;text-align:left!important}.ec-fbtn{display:block!important;text-align:center!important}.ec-leadimg,.ec-leadimg a{height:190px!important;line-height:190px!important}.ec-img,.ec-txt{display:block!important;width:100%!important;box-sizing:border-box!important}.ec-img{height:190px!important}.ec-img a{width:100%!important;height:190px!important;line-height:190px!important}.ec-txt{padding:14px 16px 16px!important}.ec-pad{padding:14px 16px 18px!important}.ec-lt{font-size:18px!important}.ec-ct{font-size:15px!important}}</style></head>
<body style="margin:0;background:#f0f0f1;font-family:Georgia,serif;color:#2c3338">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:16px 10px 0">
<table role="presentation" width="${EMAIL_WIDTH}" cellpadding="0" cellspacing="0" style="width:100%;max-width:${EMAIL_WIDTH}px">
${adRow('topo')}
<tr><td style="padding:0 0 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border-bottom:4px solid ${GREEN}"><tr>
<td class="ec-hd" width="86" valign="middle" style="width:86px;padding:10px 0 10px 10px;line-height:0;font-size:0"><a href="${esc(SITE_URL())}"><img src="${esc(SITE_URL())}/esj-logo-mark.png" alt="${esc(BRAND.name)}" width="76" height="76" style="display:block;width:76px;height:76px;border:0"></a></td>
<td class="ec-hd ec-hd3" width="1" valign="middle" style="width:1px;padding:0"><div style="width:1px;height:76px;background:#d5d8db;font-size:0;line-height:0">&nbsp;</div></td>
<td class="ec-hd ec-hd2" valign="middle" style="padding:12px 20px;font-size:12px;line-height:1.6;color:#50575e;text-align:left"><div style="margin:0 0 4px;font-size:16px;line-height:1.2;font-weight:bold;white-space:nowrap;color:#1d2327">${esc(BRAND.headline)}</div>${esc(BRAND.address)}<br>${BRAND.phones.map(esc).join(' · ')}<br>${BRAND.emails.map((m) => `<a href="mailto:${esc(m)}" style="color:#50575e;text-decoration:none">${esc(m)}</a>`).join(' · ')}</td>${headerAd}
</tr></table></td></tr>
${adRow('depois')}
${leadHtml}
${cardsBefore}
${adRow('meio')}
${cardsAfter}
${adRow('rodape')}

</table></td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${DARK}"><tr><td align="center" style="padding:0 10px"><table role="presentation" width="${EMAIL_WIDTH}" cellpadding="0" cellspacing="0" style="width:100%;max-width:${EMAIL_WIDTH}px">
<tr><td align="left" style="padding:20px 0;font-size:11px;line-height:1.8;color:#d7e0ef;text-align:left"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="ec-ft" valign="middle" style="font-size:11px;line-height:1.8;color:#d7e0ef;text-align:left"><div style="font-size:12px;font-weight:bold;color:#ffffff">${esc(BRAND.name)} · ${esc(BRAND.tagline)}</div><div>${esc(BRAND.address)}</div><div>${BRAND.phones.map(esc).join(' · ')}</div></td><td class="ec-ft" valign="middle" align="right" style="padding-left:12px;text-align:right"><a class="ec-fbtn" href="${esc(SITE_URL())}/espacos-de-publicidade" style="display:inline-block;border:1px solid #d7e0ef;color:#ffffff;font-size:11px;line-height:1.2;text-decoration:none;padding:9px 14px;white-space:nowrap">Ver espaços de publicidade</a></td></tr></table><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;border-top:1px solid #2a3f66"><tr><td valign="middle" style="padding-top:12px;font-size:11px;line-height:1.6;color:#d7e0ef;text-align:left">Recebe este e-mail porque subscreveu a newsletter. <a href="${esc(unsub)}" style="color:${LIME};text-decoration:underline">Cancelar subscrição</a></td><td class="ec-soc" valign="middle" align="right" style="padding-top:12px;padding-left:12px;white-space:nowrap;text-align:right;font-size:0;line-height:0">${BRAND.social.map((n) => `<a href="${esc(n.url)}" style="display:inline-block;margin-left:10px;text-decoration:none"><img src="${esc(SITE_URL())}/images/social/${n.key}.png" alt="${esc(n.label)}" width="20" height="20" style="display:block;width:20px;height:20px;border:0"></a>`).join('')}</td></tr></table></td></tr>
</table></td></tr></table></body></html>`;
  const text = `${BRAND.name} — as notícias de hoje (${day})\n${BRAND.address} · ${BRAND.phones.join(' · ')} · ${BRAND.emails.join(' · ')}\n\n${posts.map((p) => `${p.title}\nLer mais: ${link(p)}`).join('\n\n')}\n\nCancelar subscrição: ${unsub}\n`;
  return { subject: `ESJ · as notícias de hoje (${day})`, html, text, headers: { 'List-Unsubscribe': `<${unsub}>` } };
}

/** Envia estas notícias a cada subscritor: um e-mail para cada pessoa (ninguém vê os outros endereços), 5 de cada vez. */
async function deliver(posts: Post[], subscribers: Subscriber[]) {
  const ads = activeBySlot(await loadAds());
  const adIds = Object.values(ads).map((a) => a.id);
  const at = new Date().toISOString();
  const mailer = openMailer();
  let sent = 0;
  let failed = 0;
  try {
    for (let i = 0; i < subscribers.length; i += 5) {
      await Promise.all(
        subscribers.slice(i, i + 5).map(async (s) => {
          try {
            await mailer.send({ to: s.email, ...digestEmail(posts, s.email, ads, at) });
            sent++;
          } catch (e) {
            failed++;
            console.error('[newsletter] falha ao enviar:', e instanceof Error ? e.message : e);
          }
        }),
      );
    }
  } finally {
    mailer.close();
  }
  await recordSent(adIds, sent).catch((e) => console.error('[newsletter] publicidade:', e instanceof Error ? e.message : e));
  return { sent, failed, adIds, at };
}

export type RunResult =
  | { status: 'skipped'; reason: string; queue: number; recipients: number }
  | { status: 'dry'; queue: number; recipients: number }
  | { status: 'sent'; queue: number; recipients: number; sent: number; failed: number };

/**
 * Envia a newsletter do dia a todos os subscritores. Sem notícias na fila ou sem subscritores não envia nada.
 * `dry`: só conta (fila e destinatários), sem enviar e sem mexer no estado.
 */
export async function runNewsletter({ dry = false }: { dry?: boolean } = {}): Promise<RunResult> {
  const state = await loadState();
  const [queue, subscribers] = await Promise.all([getQueue(state), listSubscribers()]);
  const base = { queue: queue.length, recipients: subscribers.length };
  if (queue.length === 0) return { status: 'skipped', reason: 'Sem notícias novas desde o último envio.', ...base };
  if (subscribers.length === 0) return { status: 'skipped', reason: 'Ainda não há subscritores.', ...base };
  if (dry) return { status: 'dry', ...base };
  if (!mailConfigured()) throw new Error('SMTP não configurado.');

  const { sent, failed, adIds, at } = await deliver(queue, subscribers);
  if (sent > 0) {
    const record: SendRecord = { at, recipients: subscribers.length, sent, failed, news: queue.length, slugs: queue.map((p) => p.slug), ads: adIds, tracked: true };
    await saveState({ lastSentAt: record.at, history: [record, ...state.history].slice(0, 30) });
  }
  return { status: 'sent', ...base, sent, failed };
}

/**
 * Envio de notícias escolhidas à mão (sem esperar pelo das 20h). Não mexe no `lastSentAt` da fila diária; regista o envio
 * no histórico com as notícias que levou, para elas não irem outra vez na newsletter do dia.
 */
export async function sendSelected(slugs: string[]): Promise<RunResult> {
  const wanted = [...new Set(slugs)];
  const { posts } = await getAllPosts();
  const chosen = wanted.map((s) => posts.find((p) => p.slug === s)).filter((p): p is Post => Boolean(p));
  const subscribers = await listSubscribers();
  const base = { queue: chosen.length, recipients: subscribers.length };
  if (chosen.length === 0) return { status: 'skipped', reason: 'Nenhuma das notícias escolhidas foi encontrada.', ...base };
  if (subscribers.length === 0) return { status: 'skipped', reason: 'Ainda não há subscritores.', ...base };
  if (!mailConfigured()) throw new Error('SMTP não configurado.');
  const { sent, failed, adIds, at } = await deliver(chosen, subscribers);
  if (sent > 0) {
    const state = await loadState();
    const record: SendRecord = { at, recipients: subscribers.length, sent, failed, news: chosen.length, slugs: chosen.map((p) => p.slug), ads: adIds, tracked: true };
    await saveState({ ...state, history: [record, ...state.history].slice(0, 30) });
  }
  return { status: 'sent', ...base, sent, failed };
}

/* ---------- Agendamentos: envios com dia, hora e notícias escolhidas ---------- */
export type Schedule = {
  id: string;
  /** Nome opcional do horário (por exemplo «Hora matinal»), para o reconhecer ao agendar. */
  name?: string;
  /** Horário fixo: repete-se nos dias indicados (0 = domingo … 6 = sábado, hora de Maputo); `at` é sempre a próxima vez. */
  repeat?: { days: number[] };
  /** Momento do envio (ISO). A hora é a de Maputo (UTC+2, sem hora de verão). */
  at: string;
  slugs: string[];
  status: 'pending' | 'sending' | 'sent' | 'failed';
  createdAt: string;
  result?: string;
};

export async function loadSchedules(): Promise<Schedule[]> {
  return (await ler<{ lista: Schedule[] }>('newsletter_agenda'))?.lista ?? [];
}

const saveSchedules = (lista: Schedule[]) => gravar('newsletter_agenda', { lista });

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const cleanDays = (v: unknown): number[] => {
  const d = Array.isArray(v) ? [...new Set(v.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort() : [];
  return d.length ? d : ALL_DAYS;
};
const cleanName = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);

export async function addSchedule(at: string, slugs: string[], name?: string, repeat?: { days: unknown }): Promise<Schedule> {
  const list = await loadSchedules();
  const days = repeat ? cleanDays(repeat.days) : null;
  const atFinal = days ? nextOccurrence(Date.now(), ...maputoHM(at), days) : at;
  const item: Schedule = { id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36), at: atFinal, slugs: [...new Set(slugs)], ...(days ? { repeat: { days } } : {}), ...(cleanName(name) ? { name: cleanName(name) } : {}), status: 'pending', createdAt: new Date().toISOString() };
  // Mantém os pendentes e os 30 últimos já tratados.
  const done = list.filter((s) => s.status !== 'pending').slice(0, 30);
  await saveSchedules([item, ...list.filter((s) => s.status === 'pending'), ...done]);
  return item;
}

export async function removeSchedule(id: string) {
  const list = await loadSchedules();
  await saveSchedules(list.filter((s) => s.id !== id || s.status === 'sending'));
}

/** Altera um agendamento ainda pendente: nova hora, juntar ou tirar uma notícia, ou mudá-la de posição. */
export async function updateSchedule(id: string, patch: { at?: string; name?: string; days?: number[]; add?: string; remove?: string; move?: { slug: string; dir: -1 | 1 } }): Promise<Schedule> {
  const list = await loadSchedules();
  const item = list.find((s) => s.id === id);
  if (!item) throw new Error('Agendamento não encontrado.');
  if (item.status !== 'pending') throw new Error('Este envio já não se pode alterar.');
  if (patch.at) item.at = patch.at;
  if (patch.name !== undefined) {
    const n = cleanName(patch.name);
    if (n) item.name = n;
    else delete item.name;
  }
  if (item.repeat) {
    // Horário fixo: mudar a hora ou os dias recalcula a próxima vez.
    if (patch.days) item.repeat = { days: cleanDays(patch.days) };
    if (patch.at || patch.days) item.at = nextOccurrence(Date.now(), ...maputoHM(patch.at ?? item.at), item.repeat.days);
  }
  if (patch.add && !item.slugs.includes(patch.add) && item.slugs.length < MAX_NEWS) item.slugs.push(patch.add);
  if (patch.remove) item.slugs = item.slugs.filter((x) => x !== patch.remove);
  if (patch.move) {
    const i = item.slugs.indexOf(patch.move.slug);
    const j = i + patch.move.dir;
    if (i >= 0 && j >= 0 && j < item.slugs.length) [item.slugs[i], item.slugs[j]] = [item.slugs[j], item.slugs[i]];
  }
  await saveSchedules(list);
  return item;
}

/** Envia um agendamento: o resultado fica no próprio agendamento. */
async function dispatch(s: Schedule): Promise<string> {
  try {
    const r = await sendSelected(s.slugs);
    return r.status === 'sent' ? `Enviado a ${r.sent} subscritores${r.failed ? ` (${r.failed} falharam)` : ''}.` : r.status === 'skipped' ? r.reason : 'Nada enviado.';
  } catch (e) {
    return e instanceof Error ? e.message : 'Falhou.';
  }
}

async function finish(id: string, result: string, ok: boolean) {
  const fresh = await loadSchedules();
  // Horário fixo: o que foi enviado fica no histórico como um envio normal (o horário em si volta vazio para a próxima vez).
  const fixed = fresh.find((s) => s.id === id && s.repeat && s.slugs.length > 0);
  const history: Schedule[] = fixed
    ? [{ id: `${fixed.id}-${Date.now().toString(36)}`, ...(fixed.name ? { name: fixed.name } : {}), at: fixed.at, slugs: fixed.slugs, status: ok ? 'sent' : 'failed', createdAt: fixed.createdAt, result }]
    : [];
  await saveSchedules([
    ...history,
    ...fresh.map((s) => {
      if (s.id !== id) return s;
      // Horário fixo: o resultado fica registado e o horário volta, sem notícias, para a próxima vez (o que acontece depois da hora e do envio de agora).
      if (s.repeat) return { ...s, status: 'pending' as const, slugs: [], result, at: nextOccurrence(Math.max(Date.now(), new Date(s.at).getTime()) + 60_000, ...maputoHM(s.at), s.repeat.days) };
      return { ...s, status: ok ? ('sent' as const) : ('failed' as const), result };
    }),
  ]);
}

/** Envia já um agendamento (botão "Enviar agora" do painel). */
export async function runSchedule(id: string): Promise<string> {
  const list = await loadSchedules();
  const item = list.find((s) => s.id === id);
  if (!item) throw new Error('Agendamento não encontrado.');
  if (item.status !== 'pending') throw new Error('Este envio já foi tratado.');
  if (item.slugs.length === 0) throw new Error('Este envio ainda não tem notícias.');
  await saveSchedules(list.map((s) => (s.id === id ? { ...s, status: 'sending' as const } : s)));
  const result = await dispatch(item);
  await finish(id, result, /^Enviado/.test(result));
  return result;
}

/** Trinco para um só envio de cada vez: a linha não pode já existir; com mais de 10 minutos, ficou abandonada */
async function takeLock(): Promise<boolean> {
  const linha = { chave: 'newsletter_trinco', valor: { at: Date.now() } };
  if (!(await db().from('definicoes').insert(linha)).error) return true;
  const antigo = await ler<{ at: number }>(linha.chave);
  if (antigo && Date.now() - antigo.at < 10 * 60 * 1000) return false;
  await gravar(linha.chave, linha.valor);
  return true;
}

/** Envia os agendamentos cuja hora já chegou. Chamado pelo cron do servidor, pelo cron diário e pelas visitas ao site/painel. */
export async function runDueSchedules(): Promise<{ due: number; results: { id: string; result: string }[] }> {
  // Vê primeiro, sem trinco, se há algo a enviar: é o caso comum e fica barato.
  const pending = await loadSchedules();
  if (!pending.some((s) => s.status === 'pending' && new Date(s.at).getTime() <= Date.now())) return { due: 0, results: [] };
  if (!(await takeLock())) return { due: 0, results: [] };
  try {
    return await sendDue();
  } finally {
    await db().from('definicoes').delete().eq('chave', 'newsletter_trinco');
  }
}

async function sendDue(): Promise<{ due: number; results: { id: string; result: string }[] }> {
  const list = await loadSchedules();
  const due = list.filter((s) => s.status === 'pending' && new Date(s.at).getTime() <= Date.now());
  if (due.length === 0) return { due: 0, results: [] };
  // Marca como "a enviar" antes, para uma segunda chamada em simultâneo não os enviar duas vezes.
  await saveSchedules(list.map((s) => (due.some((d) => d.id === s.id) ? { ...s, status: 'sending' as const } : s)));
  const results: { id: string; result: string }[] = [];
  for (const s of due) {
    const result = s.slugs.length === 0 ? 'Sem notícias: nada foi enviado.' : await dispatch(s);
    await finish(s.id, result, /^Enviado/.test(result));
    results.push({ id: s.id, result });
  }
  return { due: due.length, results };
}

export { mailConfigured };
