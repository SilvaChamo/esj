"use client";

// Ligação das redes sociais da escola, igual à do painel dos jornais: os segredos ficam cifrados no servidor
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { CheckCircle2, ChevronDown, CircleAlert, CircleSlash, ExternalLink, Eye, EyeOff, RefreshCw, Save } from "lucide-react";
import { CarregandoTexto } from "@/components/Carregando";

type Share = "facebook" | "reels" | "instagram" | "linkedin";
/** Redes sem cartão próprio: só se publica nelas pela Metricool */
const SO_METRICOOL = { twitter: "X (Twitter)", threads: "Threads", bluesky: "Bluesky" };
type SoMetricool = keyof typeof SO_METRICOOL;
type KeyName = "metaPageId" | "metaPageToken" | "metaIgId" | "linkedinOrgId" | "linkedinToken" | "metricoolToken" | "metricoolUserId" | "metricoolBlogId";
type Data = {
  settings: Record<Share | SoMetricool, boolean>;
  configured: Record<Share, boolean>;
  keys: Record<KeyName, "painel" | "servidor" | "em-falta">;
  connection: { network: "facebook" | "instagram" | "linkedin"; state: "ligado" | "erro" | "sem-chaves"; detail: string }[] | null;
  metricool: { configured: boolean; networks: string[]; error: string | null; off: boolean };
};
type Cartao = {
  id: "metricool" | Share;
  nome: string;
  texto: string;
  nota?: string;
  guia?: { titulo: string; links: { texto: string; href: string }[]; passos: string[] };
  campos: { id: KeyName; label: string; ajuda?: string; segredo?: boolean }[];
};

const CARTOES: Cartao[] = [
  {
    id: "metricool",
    nome: "Metricool",
    texto: "As redes que ligar em app.metricool.com passam a receber as notícias publicadas, sem mais configurações",
    guia: {
      titulo: "Como ligar a Metricool",
      links: [{ texto: "Abrir app.metricool.com", href: "https://app.metricool.com" }],
      passos: [
        "Entre em app.metricool.com, abra a marca da ESJ e ligue as redes sociais",
        "Abra as definições da conta, no separador API, e copie o token de acesso (a API só existe nos planos Advanced e Custom)",
        "Os números userId e blogId aparecem no endereço da página quando a marca está aberta",
        "Cole os três valores nos campos abaixo e carregue em Guardar",
      ],
    },
    campos: [
      { id: "metricoolUserId", label: "UserId" },
      { id: "metricoolBlogId", label: "BlogId (marca)" },
      { id: "metricoolToken", label: "Token de acesso", segredo: true },
    ],
  },
  {
    id: "facebook",
    nome: "Facebook (Página)",
    texto: "Publica na Página da ESJ a foto da notícia com o título, o resumo e a ligação",
    guia: {
      titulo: "Como obter o ID e o token da Página do Facebook",
      links: [
        { texto: "Criar a app na Meta", href: "https://developers.facebook.com/apps" },
        { texto: "Explorador da API do Graph", href: "https://developers.facebook.com/tools/explorer" },
        { texto: "Prolongar o token", href: "https://developers.facebook.com/tools/debug/accesstoken" },
      ],
      passos: [
        "Entre com a conta que administra a Página da ESJ em developers.facebook.com, abra Minhas apps e carregue em Criar app (tipo Negócios)",
        "Abra o Explorador da API do Graph, escolha a app e, em Permissões, junte: pages_manage_posts, pages_read_engagement, pages_show_list e instagram_content_publish. Carregue em Gerar token de acesso",
        "Abra Prolongar o token, cole o token, carregue em Depurar e depois em Prolongar token de acesso",
        "No Explorador, cole o token prolongado, escreva me/accounts e carregue em Enviar. Na Página da ESJ, o id é o ID da Página e o access_token é o Token de acesso da Página",
        "Cole os dois valores nos campos abaixo, carregue em Guardar e depois em Verificar ligação",
      ],
    },
    campos: [
      { id: "metaPageId", label: "ID da Página", ajuda: "O id da Página, na resposta de me/accounts" },
      { id: "metaPageToken", label: "Token de acesso da Página", ajuda: "O access_token da Página, na resposta de me/accounts", segredo: true },
    ],
  },
  {
    id: "reels",
    nome: "Facebook Reels",
    texto: "Publica também nos Reels quando a notícia tem um vídeo MP4 no texto",
    nota: "Usa a mesma ligação da Página do Facebook: não precisa de mais dados",
    campos: [],
  },
  {
    id: "instagram",
    nome: "Instagram",
    texto: "Publica a foto da notícia com título e resumo na legenda",
    nota: "Usa a ligação do Facebook: a conta Instagram Business ligada à Página é encontrada sozinha",
    campos: [{ id: "metaIgId", label: "ID da conta Instagram (opcional)" }],
  },
  {
    id: "linkedin",
    nome: "LinkedIn (Página)",
    texto: "Publica na Página da ESJ no LinkedIn o título, o resumo, a foto e a ligação da notícia",
    guia: {
      titulo: "Como obter o ID e o token da Página do LinkedIn",
      links: [
        { texto: "Criar a app no LinkedIn", href: "https://www.linkedin.com/developers/apps" },
        { texto: "Gerar o token", href: "https://www.linkedin.com/developers/tools/oauth/token-generator" },
      ],
      passos: [
        "Entre com a conta que administra a Página da ESJ, abra Criar app e escolha essa Página como dona da app",
        "No separador Produtos, peça acesso à Community Management API e espere a aprovação",
        "Abra Gerar o token, escolha a app, marque a permissão w_organization_social e copie o token (dura cerca de 60 dias)",
        "O ID da Página é o número no endereço linkedin.com/company/NÚMERO",
        "Cole o ID e o token nos campos abaixo, carregue em Guardar e depois em Verificar ligação",
      ],
    },
    campos: [
      { id: "linkedinOrgId", label: "ID da Página (número)" },
      { id: "linkedinToken", label: "Token de acesso", segredo: true },
    ],
  },
];

const inputCls = "h-9 w-full min-w-0 border border-[#8c8f94] bg-white px-3 text-[13px] outline-none focus:border-[color:var(--cor-principal)]";
const botaoContorno = "flex h-9 items-center gap-1.5 whitespace-nowrap border border-[color:var(--cor-principal)] bg-white px-4 text-[13px] font-medium text-[color:var(--cor-principal)] hover:bg-[#f6f7f7] disabled:opacity-50";

function Interruptor({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onClick} className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${on ? "bg-[var(--cor-principal)]" : "bg-[#c3c4c7]"}`}>
      <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${on ? "translate-x-5" : ""}`} />
    </button>
  );
}

function Estado({ tipo, children }: { tipo: "ok" | "erro" | "sem"; children: ReactNode }) {
  const Icone = tipo === "ok" ? CheckCircle2 : tipo === "erro" ? CircleAlert : CircleSlash;
  const cor = tipo === "ok" ? "text-[color:var(--cor-principal)]" : tipo === "erro" ? "text-[#d63638]" : "text-[#646970]";
  return (
    <p className={`mt-1.5 flex items-start gap-1.5 text-[12px] ${cor}`}>
      <Icone className="mt-px h-3.5 w-3.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export default function RedesSociais() {
  const [data, setData] = useState<Data | null>(null);
  const [checking, setChecking] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  // As chaves nunca voltam do servidor: campo em branco mantém o que está guardado
  const [chaves, setChaves] = useState<Record<string, string>>({});
  const [vistas, setVistas] = useState<Record<string, boolean>>({});
  const [guias, setGuias] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const erro = (e: unknown) => setMsg({ ok: false, texto: e instanceof Error ? e.message : "Erro nas redes sociais" });

  const pedir = async (url: string, corpo?: unknown) => {
    const res = await fetch(url, corpo ? { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) } : { cache: "no-store" });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || "Erro nas redes sociais");
    return d;
  };

  const load = useCallback(async () => {
    setChecking(true);
    try {
      setData(await pedir("/api/redes-sociais?check=1"));
    } catch (e) {
      erro(e);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const guardar = async (c: Cartao) => {
    const keys = Object.fromEntries(c.campos.flatMap((f) => (chaves[f.id]?.trim() ? [[f.id, chaves[f.id].trim()]] : [])));
    if (!Object.keys(keys).length) return setMsg({ ok: false, texto: "Preencha os campos antes de guardar" });
    setBusy(c.id);
    setMsg(null);
    try {
      await pedir("/api/redes-sociais", { keys });
      setChaves((cur) => Object.fromEntries(Object.entries(cur).filter(([k]) => !(k in keys))));
      setMsg({ ok: true, texto: `${c.nome}: guardado` });
      await load();
    } catch (e) {
      erro(e);
    } finally {
      setBusy(null);
    }
  };

  const alternar = async (rede: Share | SoMetricool | "metricool", on: boolean) => {
    setMsg(null);
    try {
      await pedir("/api/redes-sociais", { [rede]: on });
      await load();
    } catch (e) {
      erro(e);
    }
  };

  if (!data) return msg ? <p className="text-[13px] text-[#d63638]">{msg.texto}</p> : <CarregandoTexto texto="A carregar as redes sociais…" />;

  const ligado = (c: Cartao) => (c.id === "metricool" ? data.metricool.configured && !data.metricool.off : data.settings[c.id]);
  const estado = (c: Cartao) => {
    if (c.id === "metricool") {
      const m = data.metricool;
      if (!m.configured) return <Estado tipo="sem">Sem ligação: faltam os três dados abaixo</Estado>;
      if (m.error) return <Estado tipo="erro">Erro na ligação: {m.error}</Estado>;
      const redes = m.networks.map((n) => CARTOES.find((x) => x.id === n)?.nome ?? SO_METRICOOL[n as SoMetricool]);
      return <Estado tipo="ok">{redes.length ? `Ligado. Redes: ${redes.join(", ")}` : "Ligado, ainda sem redes"}</Estado>;
    }
    if (!data.configured[c.id]) return <Estado tipo="sem">Sem ligação: faltam os dados de ligação</Estado>;
    if (c.id === "reels") return <Estado tipo="ok">Dados da Página definidos</Estado>;
    const conn = data.connection?.find((x) => x.network === c.id);
    if (!conn) return <Estado tipo="sem">Ligação por verificar</Estado>;
    return conn.state === "ligado" ? <Estado tipo="ok">Ligado. {conn.detail}</Estado> : <Estado tipo="erro">Erro na ligação: {conn.detail}</Estado>;
  };

  return (
    <div className="ec-admin text-[#2c3338]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-normal md:text-xl min-[1500px]:text-2xl">Redes sociais</h1>
        <button type="button" onClick={() => void load()} disabled={checking} className={botaoContorno}>
          <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} /> Verificar ligação
        </button>
      </div>

      {msg && <p className={`mb-4 border px-4 py-2 text-[13px] ${msg.ok ? "border-green-200 bg-green-50 text-green-800" : "border-red-200 bg-red-50 text-red-700"}`}>{msg.texto}</p>}

      <div className="divide-y divide-[#ccd0d4] border border-[#ccd0d4] bg-white">
        {CARTOES.map((c) => {
          const guiaAberto = guias[c.id] ?? false;
          return (
            <div key={c.id} className="p-4">
              <div className="flex items-start gap-3">
                <Interruptor on={ligado(c)} label={`Ligar ${c.nome}`} onClick={() => void alternar(c.id, !ligado(c))} />
                <div className="min-w-0 flex-1">
                  <p className="text-[16px] font-semibold text-[#1d2327]">{c.nome}</p>
                  <p className="mt-0.5 text-[12px] leading-5 text-[#50575e]">{c.texto}</p>
                  {estado(c)}
                </div>
              </div>
              <div className="mt-3 space-y-3 border-t border-[#f0f0f1] pt-3 sm:ml-14">
                {c.nota && <p className="text-[12px] leading-5 text-[#646970]">{c.nota}</p>}
                {c.id === "metricool" &&
                  (Object.keys(SO_METRICOOL) as SoMetricool[])
                    .filter((n) => data.metricool.networks.includes(n))
                    .map((n) => (
                      <div key={n} className="flex items-center gap-3 whitespace-nowrap text-[13px] font-medium">
                        <Interruptor on={data.settings[n]} label={`Partilhar no ${SO_METRICOOL[n]}`} onClick={() => void alternar(n, !data.settings[n])} />
                        {SO_METRICOOL[n]}
                      </div>
                    ))}
                {c.guia && (
                  <div className="border border-[#ccd0d4] bg-[#f6f7f7] text-[13px] leading-6">
                    <button type="button" aria-expanded={guiaAberto} onClick={() => setGuias({ ...guias, [c.id]: !guiaAberto })} className="flex w-full items-center justify-between gap-2 p-3 text-left font-medium text-[#1d2327]">
                      {c.guia.titulo}
                      <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${guiaAberto ? "rotate-180" : ""}`} />
                    </button>
                    {guiaAberto && (
                      <div className="px-3 pb-3">
                        <div className="flex flex-wrap gap-2">
                          {c.guia.links.map((l) => (
                            <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className={botaoContorno}>
                              <ExternalLink className="h-4 w-4" /> {l.texto}
                            </a>
                          ))}
                        </div>
                        <ol className="mt-3 list-decimal space-y-2 pl-5">
                          {c.guia.passos.map((p) => (
                            <li key={p}>{p}</li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </div>
                )}
                {c.campos.map((f) => (
                  <div key={f.id}>
                    <label htmlFor={`rede-${f.id}`} className="mb-1 block text-[13px] font-medium text-[#1d2327]">
                      {f.label}{" "}
                      <span className="text-[12px] font-normal text-[#646970]">({data.keys[f.id] === "painel" ? "definido" : data.keys[f.id] === "servidor" ? "definido no servidor" : "em falta"})</span>
                    </label>
                    <div className="flex">
                      <input
                        id={`rede-${f.id}`}
                        type={f.segredo && !vistas[f.id] ? "password" : "text"}
                        autoComplete="off"
                        value={chaves[f.id] || ""}
                        placeholder={data.keys[f.id] !== "em-falta" ? "Deixe em branco para manter" : ""}
                        onChange={(e) => setChaves({ ...chaves, [f.id]: e.target.value })}
                        className={inputCls}
                      />
                      {f.segredo && (
                        <button
                          type="button"
                          aria-label={vistas[f.id] ? "Esconder" : "Mostrar"}
                          onClick={() => setVistas({ ...vistas, [f.id]: !vistas[f.id] })}
                          className="flex h-9 w-9 shrink-0 items-center justify-center border border-l-0 border-[#8c8f94] text-[#50575e]"
                        >
                          {vistas[f.id] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      )}
                    </div>
                    {f.ajuda && <p className="mt-1 text-[12px] text-[#646970]">{f.ajuda}</p>}
                  </div>
                ))}
                {c.campos.length > 0 && (
                  <div className="flex justify-end">
                    <button type="button" onClick={() => void guardar(c)} disabled={busy === c.id} className="flex h-9 items-center gap-1.5 bg-[var(--cor-principal)] px-5 text-[13px] font-medium text-white hover:bg-[var(--cor-escura)] disabled:opacity-50">
                      <Save className="h-4 w-4" /> {busy === c.id ? "A guardar…" : "Guardar"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[12px] text-[#646970]">Os tokens e IDs ficam cifrados no servidor e nunca voltam ao navegador</p>
    </div>
  );
}
