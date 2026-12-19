import { getSupabaseCached } from "@/lib/supabase";

export type VideoItem = {
  id: string;
  title: string;
  url: string;
  principal?: boolean;
};

export function youtubeId(url: string) {
  const bruto = url.trim();
  const comProtocolo = /^https?:\/\//i.test(bruto) ? bruto : `https://${bruto}`;
  const texto = comProtocolo.replace(/&amp;/g, "&");
  const m = texto.match(
    /(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|live\/|shorts\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i
  );
  return m?.[1] || "";
}

export function youtubeListId(url: string) {
  const bruto = url.trim();
  const comProtocolo = /^https?:\/\//i.test(bruto) ? bruto : `https://${bruto}`;
  try {
    const u = new URL(comProtocolo.replace(/&amp;/g, "&"));
    return u.searchParams.get("list") || "";
  } catch {
    return "";
  }
}

export function vimeoId(url: string) {
  const bruto = url.trim();
  const comProtocolo = /^https?:\/\//i.test(bruto) ? bruto : `https://${bruto}`;
  const m = comProtocolo.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  return m?.[1] || "";
}

export function videoEmbedSrc(url: string) {
  const yt = youtubeId(url);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt}?rel=0`;
  const lista = youtubeListId(url);
  if (lista) return `https://www.youtube-nocookie.com/embed/videoseries?list=${lista}`;
  const vm = vimeoId(url);
  if (vm) return `https://player.vimeo.com/video/${vm}`;
  const bruto = url.trim();
  if (/facebook\.com|fb\.watch/i.test(bruto)) {
    const href = /^https?:\/\//i.test(bruto) ? bruto : `https://${bruto}`;
    return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(href)}&show_text=false`;
  }
  return "";
}

export function videoThumb(url: string) {
  const yt = youtubeId(url);
  return yt ? `https://img.youtube.com/vi/${yt}/hqdefault.jpg` : "";
}

// Canal da escola: https://www.youtube.com/@EscolaSuperiordeJornalismo
const CANAL_YOUTUBE = "UCxG3jLOmV5b1k6H1G0NqcYw";

const semEntidades = (t: string) =>
  t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

/** Últimos vídeos do canal da escola (feed público, sem chave). Se o YouTube não responder, devolve vazio. */
async function videosDoCanal(): Promise<VideoItem[]> {
  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${CANAL_YOUTUBE}`, {
      next: { revalidate: 900 },
      // A página inicial espera por isto: o YouTube não a pode prender
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    return (await res.text())
      .split("<entry>")
      .slice(1)
      .flatMap((entrada) => {
        const id = /<yt:videoId>([A-Za-z0-9_-]{11})</.exec(entrada)?.[1];
        const titulo = /<title>([^<]*)</.exec(entrada)?.[1];
        return id && titulo
          ? [{ id: `yt-${id}`, title: semEntidades(titulo), url: `https://www.youtube.com/watch?v=${id}` }]
          : [];
      });
  } catch {
    return [];
  }
}

/** O destaque escolhido na gestão, depois o canal da escola e por fim os restantes juntados à mão. */
export async function listVideos(): Promise<VideoItem[]> {
  const [daGestao, doCanal] = await Promise.all([videosDaGestao(), videosDoCanal()]);
  const escolhidos = new Set(daGestao.map((v) => youtubeId(v.url)).filter(Boolean));
  return [
    ...daGestao.filter((v) => v.principal),
    ...doCanal.filter((v) => !escolhidos.has(youtubeId(v.url))),
    ...daGestao.filter((v) => !v.principal),
  ].slice(0, 40);
}

async function videosDaGestao(): Promise<VideoItem[]> {
  const supabase = getSupabaseCached(60);
  if (!supabase) return [];
  const comPrincipal = await supabase
    .from("videos")
    .select("id, title, url, created_at, principal")
    .order("principal", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(40);
  if (!comPrincipal.error) return comPrincipal.data ?? [];
  const { data, error } = await supabase
    .from("videos")
    .select("id, title, url, created_at")
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) return [];
  return (data ?? []).map((row) => ({
    ...row,
    principal: String(row.created_at || "").startsWith("2099"),
  }));
}
