"use client";

import AdminSelect from "@/components/gestao/noticias/AdminSelect";
import { useEffect, useState } from "react";
import { listarTodasAsPautas, type PautaResumo, type TipoPauta } from "@/lib/notas";
import { CURSOS_DOCENCIA } from "@/lib/docencia";
import { gestorSessao } from "@/lib/gestao-auth";

export const TIPOS: Record<TipoPauta, string> = {
  admissao: "Pauta de Admissão",
  frequencia: "Pauta de Frequência",
  semestral: "Pauta Semestral",
  exame_final: "Pauta de Exame Final",
};

export const tituloDoCurso = (slug: string) => CURSOS_DOCENCIA.find((c) => c.slug === slug)?.titulo ?? slug;

/** Todas as pautas com notas, para aprovação. Só o Director Pedagógico vê os botões. */
export default function PautasAcademicas({ onAction }: { onAction: (m: string) => void }) {
  const [curso, setCurso] = useState("");
  const [regime, setRegime] = useState("");
  const [tipo, setTipo] = useState("");
  const [ano, setAno] = useState("");
  const [semestre, setSemestre] = useState("");
  const [todas, setTodas] = useState<PautaResumo[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [director, setDirector] = useState(false);
  const [busy, setBusy] = useState("");

  const carregar = () => {
    listarTodasAsPautas()
      .then((r) => setTodas(r ?? []))
      .catch(() => setFalhou(true));
  };

  useEffect(() => {
    carregar();
    void gestorSessao().then((s) => setDirector(Boolean(s?.directorPedagogico)));
  }, []);

  const lista = todas?.filter(
    (p) => (!curso || p.curso === curso) && (!regime || p.regime === regime) && (!tipo || p.tipoPauta === tipo) && (!ano || String(p.ano) === ano) && (!semestre || String(p.semestre) === semestre)
  );
  const chave = (p: PautaResumo) => [p.curso, p.regime, p.tipoPauta, p.cadeiraCodigo].join("|");

  const publicar = async (p: PautaResumo, publicado: boolean) => {
    setBusy(chave(p));
    try {
      const res = await fetch("/api/gestao-notas-publicar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ curso: p.curso, cadeiraCodigo: p.cadeiraCodigo, regime: p.regime, tipoPauta: p.tipoPauta, publicado }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Falha ao actualizar.");
      onAction(`${TIPOS[p.tipoPauta]} de ${p.cadeiraCodigo} ${publicado ? "aprovada — visível aos estudantes." : "retirada."}`);
      carregar();
    } catch (e) {
      onAction(e instanceof Error ? e.message : "Erro ao publicar pauta.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="space-y-6">
      <div className="relative z-10 [container-type:inline-size]">
      <div className="grid gap-3 sm:grid-cols-5 sm:gap-[min(12px,1cqw)] [&>div]:min-w-0 sm:[&>div>button]:!gap-[min(8px,0.8cqw)] sm:[&>div>button]:!px-[min(12px,1cqw)] sm:[&>div>button]:!text-[min(12px,1.4cqw)]">
        <AdminSelect value={curso} onChange={(e) => setCurso(e.target.value)} className="h-9 px-3 text-sm">
          <option value="">Todos os cursos</option>
          {CURSOS_DOCENCIA.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.titulo}
            </option>
          ))}
        </AdminSelect>
        <AdminSelect value={regime} onChange={(e) => setRegime(e.target.value)} className="h-9 px-3 text-sm">
          <option value="">Todos os regimes</option>
          <option value="diurno">Laboral</option>
          <option value="pos-laboral">Pós-laboral</option>
        </AdminSelect>
        <AdminSelect value={ano} onChange={(e) => setAno(e.target.value)} className="h-9 px-3 text-sm">
          <option value="">Todos os anos</option>
          {[1, 2, 3, 4].map((n) => (
            <option key={n} value={n}>
              {n}º ano
            </option>
          ))}
        </AdminSelect>
        <AdminSelect value={semestre} onChange={(e) => setSemestre(e.target.value)} className="h-9 px-3 text-sm">
          <option value="">Todos os semestres</option>
          <option value="1">1º semestre</option>
          <option value="2">2º semestre</option>
        </AdminSelect>
        <AdminSelect value={tipo} onChange={(e) => setTipo(e.target.value)} className="h-9 px-3 text-sm">
          <option value="">Todas as pautas</option>
          {Object.entries(TIPOS).map(([id, nome]) => (
            <option key={id} value={id}>
              {nome}
            </option>
          ))}
        </AdminSelect>
      </div>
      </div>

      {!lista ? (
        <p className="text-sm text-navy-900/50">{falhou ? "Não foi possível carregar as pautas" : "A carregar…"}</p>
      ) : lista.length === 0 ? (
        <p className="text-sm text-navy-900/50">Ainda não há pautas com notas lançadas</p>
      ) : (
        <ul className="divide-y divide-navy-100 border border-navy-100">
          {lista.map((p) => {
            const pendente = p.publicadas < p.total;
            return (
              <li key={chave(p)} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 odd:bg-white even:bg-[#f6f7f7]">
                <div>
                  <p className="font-semibold text-sm text-navy-900">
                    {p.cadeiraNome} <span className="font-mono text-xs text-navy-900/45">({p.cadeiraCodigo})</span>
                  </p>
                  <p className="text-xs text-navy-900/55 mt-0.5">
                    {TIPOS[p.tipoPauta]} · {tituloDoCurso(p.curso)} · {p.regime === "diurno" ? "Laboral" : "Pós-laboral"} · {p.ano}º ano · {p.semestre}º sem · {p.publicadas}/{p.total} aprovadas
                  </p>
                </div>
                {!director ? (
                  <span className={`text-xs font-bold ${pendente ? "text-navy-900/55" : "text-leaf"}`}>
                    {pendente ? "Por aprovar" : "Aprovada"}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busy === chave(p)}
                    onClick={() => void publicar(p, pendente)}
                    className={`px-3 py-1.5 text-xs font-bold whitespace-nowrap disabled:opacity-50 ${
                      pendente ? "bg-navy-900 text-white" : "border border-navy-100 text-navy-900"
                    }`}
                  >
                    {pendente ? "Aprovar pauta final" : "Retirar aprovação"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
