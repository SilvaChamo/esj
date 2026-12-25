"use client";

import { useEffect, useState } from "react";
import { listarTodasAsPautas, type PautaResumo } from "@/lib/notas";
import { listarCadeirasExtras, listarCadeirasOverrides, montarCatalogo, type GrupoCadeiras } from "@/lib/docencia-cadeiras";
import { CURSOS_DOCENCIA } from "@/lib/docencia";
import { CURSOS_POR_NIVEL, NIVEIS } from "@/lib/admissao";
import Select from "@/components/Select";

/** Todas as cadeiras e as notas de frequência já lançadas; quem preenche é o docente, no painel dele. */
export default function PautasFrequencia() {
  const [nivel, setNivel] = useState("Licenciatura");
  const [curso, setCurso] = useState("jornalismo");
  const [regime, setRegime] = useState("diurno");
  const [ano, setAno] = useState("");
  const [semestre, setSemestre] = useState("1");
  const [catalogo, setCatalogo] = useState<GrupoCadeiras[] | null>(null);
  const [notas, setNotas] = useState<PautaResumo[] | null>(null);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    void Promise.all([listarCadeirasExtras(), listarCadeirasOverrides()]).then(([e, o]) => setCatalogo(montarCatalogo(e.extras, o.overrides)));
    listarTodasAsPautas()
      .then((r) => setNotas((r ?? []).filter((p) => p.tipoPauta === "frequencia")))
      .catch(() => setFalhou(true));
  }, []);

  const linhas = (notas ? catalogo : null)
    // As cadeiras registadas são todas de licenciatura
    ?.filter((g) => nivel !== "Pós-Graduação" && (!curso || g.curso === curso))
    .flatMap((g) =>
      g.cadeiras
        .filter((c) => (!ano || String(c.ano) === ano) && (!semestre || String(c.semestre) === semestre))
        .sort((a, b) => a.ano - b.ano || a.semestre - b.semestre || a.nome.localeCompare(b.nome, "pt"))
        .map((c) => ({
          ...c,
          chave: `${g.curso}|${c.id}`,
          cursoNome: g.cursoNome,
          estudantes: (notas ?? [])
            .filter((p) => p.curso === g.curso && p.regime === regime && (p.cadeiraCodigo === c.codigo || p.cadeiraCodigo === c.codigoBase))
            .reduce((t, p) => t + p.total, 0),
        }))
    );

  return (
    <div className="space-y-6">
      <div className="lg:sticky lg:top-16 z-20 -mx-4 sm:-mx-5 -mt-4 sm:-mt-5 bg-white border-b border-navy-100 !px-4 sm:!px-5 py-3 !pb-5 grid sm:grid-cols-3 lg:grid-cols-[1fr_1fr_1fr_1fr_1.2fr] gap-3">
        <Select value={nivel} onChange={(e) => { setNivel(e.target.value); setCurso(""); }} className="border border-navy-100 bg-white px-3 py-2 text-sm">
          <option value="">Todos os níveis</option>
          {NIVEIS.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </Select>
        <Select value={curso} onChange={(e) => setCurso(e.target.value)} className="border border-navy-100 bg-white px-3 py-2 text-sm">
          <option value="">Todos os cursos</option>
          {(nivel === "Pós-Graduação" ? CURSOS_POR_NIVEL[nivel] : CURSOS_DOCENCIA).map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.titulo}
            </option>
          ))}
        </Select>
        <Select value={regime} onChange={(e) => setRegime(e.target.value)} className="border border-navy-100 bg-white px-3 py-2 text-sm">
          <option value="diurno">Laboral</option>
          <option value="pos-laboral">Pós-laboral</option>
        </Select>
        <Select value={ano} onChange={(e) => setAno(e.target.value)} className="border border-navy-100 bg-white px-3 py-2 text-sm">
          <option value="">Todos os anos</option>
          {[1, 2, 3, 4].map((n) => (
            <option key={n} value={n}>
              {n}º ano
            </option>
          ))}
        </Select>
        <Select value={semestre} onChange={(e) => setSemestre(e.target.value)} className="border border-navy-100 bg-white px-3 py-2 text-sm">
          <option value="">Todos os semestres</option>
          <option value="1">1º semestre</option>
          <option value="2">2º semestre</option>
        </Select>
      </div>

      {!linhas ? (
        <p className="text-sm text-navy-900/50">{falhou ? "Não foi possível carregar as pautas" : "A carregar…"}</p>
      ) : linhas.length === 0 ? (
        <p className="text-sm text-navy-900/50">Nenhuma cadeira com este filtro</p>
      ) : (
        <ul className="divide-y divide-navy-100 border border-navy-100">
          {linhas.map((c) => (
            <li key={c.chave} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 odd:bg-white even:bg-[#f6f7f7]">
              <div>
                <p className="font-semibold text-sm text-navy-900">
                  {c.nome} <span className="font-mono text-xs text-navy-900/45">({c.codigo})</span>
                </p>
                <p className="text-xs text-navy-900/55 mt-0.5">
                  {c.cursoNome} · {c.ano}º ano · {c.semestre}º sem
                </p>
              </div>
              <span className="text-xs text-navy-900/55 whitespace-nowrap">
                {c.estudantes ? `${c.estudantes} com notas` : "Sem notas"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
