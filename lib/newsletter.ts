// Newsletter das notícias, como no painel dos jornais: fila diária, envios agendados e histórico
import { createHmac, timingSafeEqual } from "crypto";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { emailProvider, emailsValidos, enviarUmEmail, htmlNewsletter } from "@/lib/email";
import { siteOrigin } from "@/lib/social";
import { ALL_DAYS, maputoHM, nextOccurrence } from "@/lib/hora-maputo";

const MAX_NEWS = 20;

export type Noticia = { slug: string; title: string; excerpt: string | null; image: string | null; published_at: string };
export type Envio = { at: string; recipients: number; sent: number; failed: number; news: number; slugs: string[] };
type Estado = { lastSentAt?: string; history: Envio[] };
export type Agendamento = {
  id: string;
  name?: string;
  /** Horário fixo: repete nos dias indicados (0 = domingo), hora de Maputo; `at` é sempre a próxima vez */
  repeat?: { days: number[] };
  at: string;
  slugs: string[];
  status: "pending" | "sending" | "sent" | "failed";
  result?: string;
};

function db() {
  const cliente = getSupabaseAdmin();
  if (!cliente) throw new Error("Base de dados sem chaves");
  return cliente;
}

// Um erro de leitura sobe: ler «vazio» às cegas repetia envios e apagava a agenda ao guardar
async function ler<T>(chave: string): Promise<T | null> {
  const { data, error } = await db().from("definicoes").select("valor").eq("chave", chave).maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.valor as T) ?? null;
}
async function gravar(chave: string, valor: unknown) {
  const { error } = await db().from("definicoes").upsert({ chave, valor, updated_at: new Date().toISOString() }, { onConflict: "chave" });
  if (error) throw new Error(error.message);
}

const lerEstado = async (): Promise<Estado> => (await ler<Estado>("newsletter")) ?? { history: [] };
export const lerAgenda = async () => (await ler<{ lista: Agendamento[] }>("newsletter_agenda"))?.lista ?? [];
const gravarAgenda = (lista: Agendamento[]) => gravar("newsletter_agenda", { lista });

/** Notícias publicadas, as mais recentes primeiro */
export async function noticiasPublicadas(): Promise<Noticia[]> {
  const { data, error } = await db()
    .from("noticias")
    .select("slug, title, excerpt, image, published_at")
    .or("estado.is.null,estado.eq.publicado")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []) as Noticia[];
}

async function subscritores(): Promise<string[]> {
  const todos: string[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await db().from("newsletter").select("email").range(de, de + 999);
    if (error) throw new Error(error.message);
    todos.push(...(data ?? []).map((r) => String(r.email)));
    if (!data || data.length < 1000) return emailsValidos(todos);
  }
}

/** A fila: notícias publicadas desde o último envio (sem envio anterior, as das últimas 24 h) */
function filaDe(estado: Estado, agenda: Agendamento[], todas: Noticia[]) {
  const desde = estado.lastSentAt ? Date.parse(estado.lastSentAt) : Date.now() - 24 * 3600_000;
  // O que já seguiu à mão, ou está reservado para um envio marcado, não vai também na newsletter do dia
  const fora = new Set([
    ...estado.history.filter((h) => Date.parse(h.at) > desde).flatMap((h) => h.slugs),
    ...agenda.filter((a) => a.status === "pending" || a.status === "sending").flatMap((a) => a.slugs),
  ]);
  return todas.filter((n) => !fora.has(n.slug) && Date.parse(n.published_at) > desde).slice(0, MAX_NEWS);
}

const segredo = () => {
  const s = process.env.AUTH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET não está definido");
  return s;
};
const assinatura = (email: string) => createHmac("sha256", segredo()).update(`newsletter:${email}`).digest("hex").slice(0, 32);
export function assinaturaValida(email: string, t: string) {
  const boa = assinatura(email);
  return t.length === boa.length && timingSafeEqual(Buffer.from(t), Buffer.from(boa));
}

export const corpo = (noticias: Noticia[], email?: string) =>
  htmlNewsletter({
    origem: siteOrigin(),
    pecas: noticias.map((n) => ({ title: n.title, resumo: n.excerpt ?? "", slug: n.slug, image: n.image ?? undefined })),
    cancelar: email ? `${siteOrigin()}/api/newsletter/cancelar?e=${encodeURIComponent(email)}&t=${assinatura(email)}` : undefined,
  });

/** Um e-mail por pessoa (ninguém vê os outros endereços), 5 de cada vez */
async function entregar(noticias: Noticia[], para: string[]): Promise<Envio> {
  if (!emailProvider()) throw new Error("O envio de correio não está configurado no servidor");
  const dia = new Date().toLocaleDateString("pt-PT", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Maputo" });
  const assunto = noticias.length === 1 ? noticias[0].title : `ESJ · as notícias de ${dia}`;
  let sent = 0;
  for (let i = 0; i < para.length; i += 5) {
    const feitos = await Promise.allSettled(para.slice(i, i + 5).map((email) => enviarUmEmail(email, assunto, corpo(noticias, email))));
    sent += feitos.filter((f) => f.status === "fulfilled").length;
  }
  return { at: new Date().toISOString(), recipients: para.length, sent, failed: para.length - sent, news: noticias.length, slugs: noticias.map((n) => n.slug) };
}

/** Envia e regista no histórico; `diario` marca também o último envio da fila */
async function enviar(noticias: Noticia[], diario: boolean): Promise<string> {
  if (!noticias.length) return "Sem notícias novas: nada foi enviado";
  const para = await subscritores();
  if (!para.length) return "Ainda não há subscritores: nada foi enviado";
  const envio = await entregar(noticias, para);
  if (envio.sent) {
    const estado = await lerEstado();
    await gravar("newsletter", { lastSentAt: diario ? envio.at : estado.lastSentAt, history: [envio, ...estado.history].slice(0, 30) });
  }
  return `Enviado a ${envio.sent} subscritores${envio.failed ? ` (${envio.failed} falharam)` : ""}`;
}

export const enviarFila = async () => enviar(filaDe(await lerEstado(), await lerAgenda(), await noticiasPublicadas()), true);

/** Hora do envio diário; da primeira vez fica marcada para as 20:00 de Maputo, sem enviar nada */
async function horaDiaria(): Promise<string> {
  const guardada = (await ler<{ at: string }>("newsletter_diario"))?.at;
  if (guardada) return guardada;
  const at = nextOccurrence(Date.now(), 20, 0, ALL_DAYS);
  await gravar("newsletter_diario", { at });
  return at;
}
export const mudarHora = (hora: number, minuto: number) => gravar("newsletter_diario", { at: nextOccurrence(Date.now(), hora, minuto, ALL_DAYS) });

export async function resumo() {
  const [estado, agenda, todas, para, dailyAt] = await Promise.all([lerEstado(), lerAgenda(), noticiasPublicadas(), subscritores(), horaDiaria()]);
  const fila = filaDe(estado, agenda, todas);
  return {
    subscribers: para.length,
    smtp: Boolean(emailProvider()),
    dailyAt,
    queue: fila,
    preview: fila.length ? corpo(fila) : "",
    schedules: agenda.filter((a) => a.status === "pending" || a.status === "sending").sort((a, b) => a.at.localeCompare(b.at)),
    history: estado.history,
    news: todas.map((n) => ({ slug: n.slug, title: n.title })),
  };
}

export async function agendar(at: string, name?: string, days?: number[]) {
  if (Number.isNaN(Date.parse(at))) throw new Error("Indique o dia e a hora");
  if (!days?.length && Date.parse(at) <= Date.now()) throw new Error("Escolha uma hora que ainda não passou");
  const item: Agendamento = {
    id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36),
    at: days?.length ? nextOccurrence(Date.now(), ...maputoHM(at), days) : new Date(at).toISOString(),
    ...(days?.length ? { repeat: { days } } : {}),
    ...(name?.trim() ? { name: name.trim().slice(0, 40) } : {}),
    slugs: [],
    status: "pending",
  };
  const lista = await lerAgenda();
  await gravarAgenda([item, ...lista.filter((a) => a.status === "pending"), ...lista.filter((a) => a.status !== "pending").slice(0, 30)]);
}

/** Muda as notícias de um envio pendente; sem `id`, junta ao próximo marcado */
export async function alterar(id: string | undefined, patch: { add?: string; remove?: string; move?: { slug: string; dir: -1 | 1 } }) {
  const lista = await lerAgenda();
  const item = id ? lista.find((a) => a.id === id) : lista.filter((a) => a.status === "pending").sort((a, b) => a.at.localeCompare(b.at))[0];
  if (!item) throw new Error(id ? "Agendamento não encontrado" : "Crie primeiro um horário em Newsletter, separador Agendamento");
  if (item.status !== "pending") throw new Error("Este envio já não se pode alterar");
  if (patch.add && !item.slugs.includes(patch.add) && item.slugs.length < MAX_NEWS) item.slugs.push(patch.add);
  if (patch.remove) item.slugs = item.slugs.filter((s) => s !== patch.remove);
  if (patch.move) {
    const i = item.slugs.indexOf(patch.move.slug);
    const j = i + patch.move.dir;
    if (i >= 0 && j >= 0 && j < item.slugs.length) [item.slugs[i], item.slugs[j]] = [item.slugs[j], item.slugs[i]];
  }
  await gravarAgenda(lista);
}

export const apagarAgendamento = async (id: string) => gravarAgenda((await lerAgenda()).filter((a) => a.id !== id || a.status === "sending"));
export async function apagarEnvio(at: string) {
  const estado = await lerEstado();
  await gravar("newsletter", { ...estado, history: estado.history.filter((h) => h.at !== at) });
}

/** Envia um agendamento e deixa lá o resultado; o horário fixo volta, vazio, para a vez seguinte */
async function despachar(id: string): Promise<string> {
  const lista = await lerAgenda();
  const item = lista.find((a) => a.id === id);
  if (!item || item.status !== "pending") throw new Error("Este envio já foi tratado");
  await gravarAgenda(lista.map((a) => (a.id === id ? { ...a, status: "sending" as const } : a)));
  let result: string;
  try {
    const todas = await noticiasPublicadas();
    result = await enviar(item.slugs.flatMap((s) => todas.filter((n) => n.slug === s)), false);
  } catch (e) {
    result = (e as Error).message;
  }
  const ok = result.startsWith("Enviado");
  await gravarAgenda(
    (await lerAgenda()).map((a) => {
      if (a.id !== id) return a;
      if (a.repeat) return { ...a, status: "pending" as const, slugs: [], result, at: nextOccurrence(Math.max(Date.now(), Date.parse(a.at)) + 60_000, ...maputoHM(a.at), a.repeat.days) };
      return { ...a, status: ok ? ("sent" as const) : ("failed" as const), result };
    })
  );
  return result;
}

/** Um só envio de cada vez, seja quem for que chame: o trinco é uma linha que não pode já existir */
async function comTrinco<T>(trabalho: () => Promise<T>): Promise<T> {
  const linha = { chave: "newsletter_trinco", valor: { at: Date.now() } };
  const novo = await db().from("definicoes").insert(linha);
  if (novo.error) {
    const antigo = await ler<{ at: number }>("newsletter_trinco");
    // Com mais de 10 minutos, ficou abandonado
    if (antigo && Date.now() - antigo.at < 600_000) throw new Error("Há um envio em curso; tente dentro de momentos");
    await gravar(linha.chave, linha.valor);
  }
  try {
    return await trabalho();
  } finally {
    await db().from("definicoes").delete().eq("chave", "newsletter_trinco");
  }
}

export const enviarAgora = (id?: string) => comTrinco(() => (id ? despachar(id) : enviarFila()));

/** Envia o que já está na hora: agendamentos e depois a newsletter do dia */
export async function enviarDevidos() {
  const [agenda, diaria] = await Promise.all([lerAgenda(), horaDiaria()]);
  const devidos = agenda.filter((a) => a.status === "pending" && Date.parse(a.at) <= Date.now());
  const horaDoDia = Date.parse(diaria) <= Date.now();
  if (!devidos.length && !horaDoDia) return { due: 0, results: [] as string[] };
  return comTrinco(async () => {
    const results: string[] = [];
    for (const a of devidos) results.push(await despachar(a.id));
    if (horaDoDia) {
      // Marca a próxima vez antes de enviar, para não repetir
      await gravar("newsletter_diario", { at: nextOccurrence(Date.now() + 60_000, ...maputoHM(diaria), ALL_DAYS) });
      results.push(await enviarFila());
    }
    return { due: results.length, results };
  });
}
