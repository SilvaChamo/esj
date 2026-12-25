"use client";

import { useEffect, useState } from "react";
import Select from "@/components/Select";

type Linha = { id: number; quando: string; conta: string; operacao: string; tabela: string; registo: string | null; alteracoes: Record<string, [string | null, string | null] | null> | null; transaccao: number };

const ACCOES: Record<string, string> = { INSERT: "Criou", UPDATE: "Alterou", DELETE: "Eliminou" };
const ONDE: Record<string, string> = {
  contas: "Contas",
  anuncios: "Anúncios",
  assinaturas: "Assinaturas",
  biblioteca_cientifica: "Biblioteca",
  cadeiras_adicionais: "Cadeiras",
  cadeiras_overrides: "Cadeiras",
  calendario_academico: "Calendário",
  calendario_detalhado: "Calendário",
  contactos: "Contactos",
  definicoes: "Definições",
  docencia_cadeiras: "Cadeiras dos docentes",
  docencia_materiais: "Materiais",
  documentos_direccao: "Documentos da Direcção",
  editais: "Editais",
  estudantes_notas: "Notas",
  eventos_esj: "Eventos",
  exame_salas: "Salas de exame",
  folha_academica: "Folha académica",
  inscricoes: "Candidaturas",
  inscricoes_eventos: "Inscrições em eventos",
  livros: "Livros",
  minutas_modelos: "Modelos de minutas",
  newsletter: "Newsletter",
  noticias: "Notícias",
  numeracao_estudantes: "Numeração de estudantes",
  pauta_admissao: "Pauta de candidatura",
  pedidos_minuta: "Pedidos de minuta",
  pedidos_turma: "Pedidos de turma",
  publicacoes: "Publicações",
  situacao_estudante: "Situação do estudante",
  turma_estudantes: "Turmas",
  videos: "Vídeos",
};

const PERIODOS: [string, string][] = [["7", "Com mais de 1 semana"], ["30", "Com mais de 1 mês"], ["90", "Com mais de 3 meses"], ["180", "Com mais de 6 meses"], ["365", "Com mais de 1 ano"], ["0", "Todo o histórico"]];

const quandoPt = (v: string) => new Date(v).toLocaleString("pt-PT", { timeZone: "Africa/Maputo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

const detalhe = (a: Linha["alteracoes"]) =>
  a ? Object.entries(a).map(([campo, v]) => (v ? `${campo}: ${v[0] ?? "—"} → ${v[1] ?? "—"}` : campo)).join("; ") : "";

/** Uma gravação de muitas linhas (ex.: uma pauta) aparece numa só */
function agrupar(linhas: Linha[]) {
  const grupos = new Map<string, Linha & { total: number }>();
  for (const l of linhas) {
    const chave = `${l.transaccao}|${l.conta}|${l.tabela}|${l.operacao}|${l.tabela === "contas" ? l.id : ""}`;
    const g = grupos.get(chave);
    if (g) g.total += 1;
    else grupos.set(chave, { ...l, total: 1 });
  }
  return Array.from(grupos.values());
}

export default function Accoes() {
  const [linhas, setLinhas] = useState<Linha[] | null>(null);
  const [erro, setErro] = useState("");
  const [conta, setConta] = useState("");
  const [accao, setAccao] = useState("");
  const [onde, setOnde] = useState("");
  const [periodo, setPeriodo] = useState("");
  const [aLimpar, setALimpar] = useState(false);

  const ler = () =>
    fetch("/api/accoes")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setErro("");
        setLinhas(d.linhas);
      })
      .catch((e) => {
        setErro(e.message || "Não foi possível ler o registo");
        setLinhas([]);
      });

  useEffect(() => {
    void ler();
  }, []);

  const limpar = async () => {
    const nome = PERIODOS.find(([v]) => v === periodo)?.[1];
    if (!nome || !window.confirm(`Limpar o histórico: ${nome.toLowerCase()}? Não se pode recuperar.`)) return;
    setALimpar(true);
    try {
      const r = await fetch(`/api/accoes?dias=${periodo}`, { method: "DELETE" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Não foi possível limpar o histórico");
      setPeriodo("");
      await ler();
      window.alert(`${d.apagadas} registo(s) apagado(s)`);
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Não foi possível limpar o histórico");
    } finally {
      setALimpar(false);
    }
  };

  const grupos = agrupar(linhas ?? []);
  const visiveis = grupos.filter((l) => (!conta || l.conta === conta) && (!accao || l.operacao === accao) && (!onde || (ONDE[l.tabela] || l.tabela) === onde));
  const unicos = (v: string[]) => Array.from(new Set(v)).sort((a, b) => a.localeCompare(b, "pt"));

  return (
    <div className="space-y-6">
      <div className="lg:sticky lg:top-16 z-20 -mx-4 sm:-mx-5 -mt-4 sm:-mt-5 bg-navy-50 border-b border-navy-100 !px-4 sm:!px-5 !py-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_calc((100%_-_168px)/4_+_132px)]">
        {[
          { rotulo: "Conta", valor: conta, mudar: setConta, todos: "Todas as contas", opcoes: unicos(grupos.map((l) => l.conta)).map((v) => [v, v]) },
          { rotulo: "Acção", valor: accao, mudar: setAccao, todos: "Todas as acções", opcoes: Object.entries(ACCOES) },
          { rotulo: "Onde", valor: onde, mudar: setOnde, todos: "Todo o site", opcoes: unicos(grupos.map((l) => ONDE[l.tabela] || l.tabela)).map((v) => [v, v]) },
        ].map((f) => (
          <div key={f.rotulo} className="min-w-0">
            <Select aria-label={f.rotulo} className="esj-field" value={f.valor} onChange={(e) => f.mudar(e.target.value)}>
              <option value="">{f.todos}</option>
              {f.opcoes.map(([v, r]) => (
                <option key={v} value={v}>{r}</option>
              ))}
            </Select>
          </div>
        ))}
        {/* Período e botão numa só peça */}
        <div className="contents sm:flex sm:min-w-0">
          <div className="min-w-0 flex-1">
          <Select aria-label="Período a limpar" className="esj-field" value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
            <option value="">Período a limpar</option>
            {PERIODOS.map(([v, r]) => (
              <option key={v} value={v}>{r}</option>
            ))}
          </Select>
          </div>
          <button type="button" onClick={() => void limpar()} disabled={!periodo || aLimpar} className="!h-9 max-sm:col-span-2 sm:w-[132px] shrink-0 sm:-ml-px relative border border-crimson/50 bg-white text-crimson text-xs font-bold whitespace-nowrap hover:bg-crimson hover:text-white disabled:text-crimson/50 disabled:hover:bg-white disabled:hover:text-crimson/50">
          {aLimpar ? "A limpar…" : "Limpar histórico"}
          </button>
        </div>
      </div>

      {!linhas || visiveis.length === 0 ? (
        <div className="gestao-list-card px-5 py-8 text-center text-navy-900/50 text-xs">
          {!linhas ? "A carregar…" : erro || "Ainda não há acções registadas"}
        </div>
      ) : (
        <div className="gestao-list-card overflow-x-auto">
          <table className="pauta-tabela w-full min-w-[960px] text-[11px] [&_tr>*]:border-[#d7e1ec] [&_tr>*]:!px-[15px] [&_tr>*:not(:nth-child(2))]:w-px [&_tr>*:nth-child(n+3)]:!text-right">
            <thead>
              <tr className="gestao-list-header text-left">
                {["Data e hora", "Conta", "Acção", "Onde", "Registo", "O que mudou"].map((c) => (
                  <th key={c} className="px-1 py-2 whitespace-nowrap">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visiveis.map((l, i) => (
                <tr key={l.id} className={`gestao-list-row [&.gestao-list-row]:text-[11px] ${i % 2 ? "[&.gestao-list-row]:bg-[#f6f9fc]" : "[&.gestao-list-row]:bg-white"}`}>
                  <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{quandoPt(l.quando)}</td>
                  <td className="px-1 py-2 text-navy-900 whitespace-nowrap">{l.conta}</td>
                  <td className={`px-1 py-2 font-semibold whitespace-nowrap ${l.operacao === "DELETE" ? "text-crimson" : l.operacao === "INSERT" ? "text-leaf" : "text-sky"}`}>{ACCOES[l.operacao] || l.operacao}</td>
                  <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{ONDE[l.tabela] || l.tabela}</td>
                  <td className="px-1 py-2 text-navy-900 whitespace-nowrap">{l.total > 1 ? `${l.total} registos` : l.registo || "—"}</td>
                  <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{(l.total === 1 && detalhe(l.alteracoes)) || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
