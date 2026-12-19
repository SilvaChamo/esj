import { NextRequest, NextResponse } from "next/server";
import { pedirSuperAdmin } from "@/lib/gestao-api-auth";
import { configured, loadSettings, loadShares, metricool, shareNews, NETWORKS, type Network } from "@/lib/social";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const semPermissao = () => NextResponse.json({ error: "Sem permissão" }, { status: 403 });

/** Que redes estão disponíveis e quais já receberam esta notícia */
export async function GET(req: NextRequest) {
  if (!(await pedirSuperAdmin())) return semPermissao();
  const slug = req.nextUrl.searchParams.get("slug") || "";
  const mc = await metricool(req.nextUrl.searchParams.get("fresh") === "1");
  const [settings, shared, ok] = await Promise.all([loadSettings(), slug ? loadShares(slug) : Promise.resolve({}), configured()]);
  return NextResponse.json({
    metricool: { configured: mc.configured, error: mc.error ?? (mc.off ? "A Metricool está desligada em Redes sociais" : null) },
    networks: NETWORKS.map((n) => ({ network: n, enabled: settings[n], configured: ok[n], shared: Boolean((shared as Record<string, unknown>)[n]) })),
  });
}

/** Partilha uma notícia já gravada: uma falha aqui nunca desfaz a publicação no site */
export async function POST(req: NextRequest) {
  if (!(await pedirSuperAdmin())) return semPermissao();
  try {
    const { slug, networks } = (await req.json()) as { slug?: string; networks?: unknown };
    if (!slug) return NextResponse.json({ error: "Notícia inválida" }, { status: 400 });
    const wanted = (Array.isArray(networks) ? networks : []).filter((n): n is Network => NETWORKS.includes(n as Network));
    return NextResponse.json({ results: wanted.length ? await shareNews(slug, wanted) : [] });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Erro ao partilhar" }, { status: 500 });
  }
}
