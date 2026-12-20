import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { pedirSuperAdmin } from "@/lib/gestao-api-auth";
import { configured, connectionStatus, keysState, loadProfiles, loadSettings, saveProfiles, metricool, saveKeys, saveMetricool, saveSettings, NETWORKS } from "@/lib/social";

export const dynamic = "force-dynamic";

const semPermissao = () => NextResponse.json({ error: "Sem permissão" }, { status: 403 });

/** Redes escolhidas, que chaves estão definidas (nunca os valores) e, com ?check=1, o estado da ligação */
export async function GET(req: NextRequest) {
  if (!(await pedirSuperAdmin())) return semPermissao();
  const check = req.nextUrl.searchParams.get("check") === "1";
  const mc = await metricool(check);
  const [settings, profiles, keys, ok] = await Promise.all([loadSettings(), loadProfiles(), keysState(), configured()]);
  const connection = check ? await connectionStatus() : null;
  return NextResponse.json({ settings, profiles, configured: ok, keys, connection, metricool: { configured: mc.configured, networks: mc.networks, error: mc.error ?? null, off: mc.off === true } });
}

/** Liga ou desliga cada rede e guarda as chaves (vão cifradas, só o servidor as lê) */
export async function PUT(req: NextRequest) {
  if (!(await pedirSuperAdmin())) return semPermissao();
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const patch: Record<string, boolean> = {};
    for (const n of NETWORKS) if (typeof body[n] === "boolean") patch[n] = body[n] as boolean;
    if (body.keys && typeof body.keys === "object") await saveKeys(body.keys as Record<string, unknown>);
    if (typeof body.metricool === "boolean") await saveMetricool(body.metricool);
    const profiles = body.profiles && typeof body.profiles === "object" ? await saveProfiles(body.profiles as Record<string, unknown>) : undefined;
    if (profiles) {
      // As redes do cabeçalho e do rodapé do site passam a ser estas
      revalidateTag("social");
      revalidatePath("/", "layout");
    }
    return NextResponse.json({ ok: true, settings: await saveSettings(patch), ...(profiles ? { profiles } : {}) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Erro ao guardar as definições" }, { status: 500 });
  }
}
