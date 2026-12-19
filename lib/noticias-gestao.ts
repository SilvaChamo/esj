import { createBrowserSupabase } from "@/lib/supabase/browser";
import { slugify } from "@/lib/cms";
import { sanitizarCorpo } from "@/lib/corpo-noticia";

export type EstadoNoticia = "publicado" | "revisao" | "rascunho" | "arquivado" | "lixo";

export const ESTADO_NOME: Record<EstadoNoticia, string> = {
  publicado: "Publicada",
  revisao: "Pendente",
  rascunho: "Rascunho",
  arquivado: "Arquivada",
  lixo: "No lixo",
};

export const CATEGORIAS_BASE = ["Escola", "Admissões", "Eventos", "Investigação", "Publicações"];

export type Recorte = { url: string; original: string; rect: { x: number; y: number; width: number; height: number; light?: number } };

export type NoticiaGestao = {
  slug: string;
  title: string;
  excerpt: string;
  body: string[] | null;
  image: string;
  estado: EstadoNoticia | null;
  views: number | null;
  published_at: string;
  categorias: string[] | null;
  destaque: boolean | null;
  legenda: string | null;
  recorte: Recorte | null;
};

const dataPorExtenso = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-PT", { day: "numeric", month: "long", year: "numeric" });

export async function listarNoticiasPainel(): Promise<NoticiaGestao[]> {
  const { data, error } = await createBrowserSupabase()
    .from("noticias")
    .select("slug, title, excerpt, body, image, estado, views, published_at, categorias, destaque, legenda, recorte")
    .order("published_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as NoticiaGestao[];
}

/** Grava uma notícia nova (sem `slug`) ou existente; devolve o slug, que só muda se a edição rápida o pedir. */
export async function gravarNoticia(input: {
  slug?: string;
  /** Endereço novo, pedido na edição rápida. */
  novoSlug?: string;
  title: string;
  excerpt: string;
  html: string;
  image: string;
  estado: EstadoNoticia;
  categorias: string[];
  destaque: boolean;
  legenda: string;
  recorte: Recorte | null;
  /** Data de publicação a manter; vazio = a de agora. */
  data?: string;
}) {
  const supabase = createBrowserSupabase();
  const publicadaEm = input.data || new Date().toISOString();
  const html = sanitizarCorpo(input.html);
  const linha = {
    title: input.title,
    excerpt: input.excerpt,
    body: [html || input.excerpt || input.title],
    image: input.image || "/studentes.jpg",
    estado: input.estado,
    categorias: input.categorias,
    destaque: input.destaque,
    legenda: input.legenda,
    recorte: input.recorte,
    published_at: publicadaEm,
    date_label: dataPorExtenso(publicadaEm),
  };

  if (input.slug) {
    const slug = (input.novoSlug && slugify(input.novoSlug)) || input.slug;
    const { data, error } = await supabase.from("noticias").update({ ...linha, slug }).eq("slug", input.slug).select("slug");
    if (error?.code === "23505") throw new Error("Já existe uma notícia com esse endereço");
    if (error) throw error;
    if (!data?.length) throw new Error("Não foi possível gravar. Inicie a sessão de novo");
    return slug;
  }

  const base = slugify(input.title) || "noticia";
  for (let i = 1; i < 30; i += 1) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const { error } = await supabase.from("noticias").insert({ ...linha, slug });
    if (!error) return slug;
    if (error.code !== "23505") throw error;
  }
  throw new Error("Já existem muitas notícias com este título");
}

export async function mudarEstado(slugs: string[], estado: EstadoNoticia) {
  const { error } = await createBrowserSupabase().from("noticias").update({ estado }).in("slug", slugs);
  if (error) throw error;
}

export async function apagarNoticias(slugs: string[]) {
  const { error } = await createBrowserSupabase().from("noticias").delete().in("slug", slugs);
  if (error) throw error;
}
