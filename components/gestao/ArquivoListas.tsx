"use client";

import { useEffect, useState } from "react";
import Select from "@/components/Select";
import { apelidoNome, codigoCurso, separarNome } from "@/lib/admissao";
import { CURSOS_DOCENCIA } from "@/lib/docencia";
import { NOME_ESTADO, semestreDeCalendario, type RegistoPropina } from "@/lib/propinas";
import { estadoReal, listarSituacaoCompleta, type EstudanteSituacao } from "@/lib/situacao";
import type { LinhaLista } from "@/lib/listas";

const REGIMES: Record<string, string> = { diurno: "Laboral", "pos-laboral": "Pós-laboral" };
const SITUACOES = ["Activo", "Trancou", "Desistiu", "Defenderam", "Não defenderam"];
const COR: Record<string, string> = { pago: "text-leaf", analise: "text-sky" };

/** As listas guardadas dos anos passados, por semestre, com a situação e a propina desses estudantes vistas hoje */
export default function ArquivoListas({ abrirFicha }: { abrirFicha: (numero: string) => void }) {
  const actual = semestreDeCalendario().anoLectivo;
  const [guardados, setGuardados] = useState<number[]>([]);
  const [ano, setAno] = useState(actual - 1);
  const [semestre, setSemestre] = useState(2);
  const [situacao, setSituacao] = useState("");
  const [propina, setPropina] = useState("");
  const [busca, setBusca] = useState("");
  const [semestres, setSemestres] = useState<Record<string, LinhaLista[]> | null>(null);
  const [alunos, setAlunos] = useState<Map<string, EstudanteSituacao> | null>(null);
  const [registos, setRegistos] = useState<(RegistoPropina & { numero: string })[] | null>(null);
  const [falhou, setFalhou] = useState(false);

  const ler = (url: string) => fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject()));

  useEffect(() => {
    ler("/api/propinas?listas=1").then((j) => setGuardados(j.anos)).catch(() => setFalhou(true));
    ler("/api/propinas?todos=1").then((j) => setRegistos(j.linhas)).catch(() => setFalhou(true));
    listarSituacaoCompleta()
      .then((rows) => setAlunos(new Map(rows.map((r) => [r.numero.toUpperCase(), r]))))
      .catch(() => setFalhou(true));
  }, []);

  useEffect(() => {
    setSemestres(null);
    ler(`/api/propinas?lista=${ano}`).then((j) => setSemestres(j.semestres)).catch(() => setFalhou(true));
  }, [ano]);

  const anos = Array.from(new Set([actual - 1, actual - 2, actual - 3, ...guardados.filter((a) => a < actual)])).sort((a, b) => b - a);
  const lista = semestres?.[semestre] ?? [];
  const lido = semestres && alunos && registos;
  const termo = busca.trim().toLowerCase();
  const visiveis = (lido ? lista : [])
    .map((l) => {
      const aluno = alunos!.get(l.numero);
      const real = aluno && estadoReal(aluno);
      // A propina do semestre escolhido, no ano do curso em que o estudante estava
      const registo = registos!.find((r) => r.numero.toUpperCase() === l.numero && r.ano === l.ano && r.semestre === semestre && r.estado);
      return { ...l, real, estado: registo?.estado || "falta", valor: registo?.valor ?? "", apelido: separarNome(l.nome).apelido };
    })
    .filter((l) => !situacao || (situacao === "Defenderam" ? l.real?.defesa === "defendeu" : situacao === "Não defenderam" ? l.real?.defesa !== "defendeu" : (l.matricula === "trancado" ? "Trancou" : l.matricula === "desistiu" ? "Desistiu" : "Activo") === situacao))
    .filter((l) => !propina || l.estado === propina)
    .filter((l) => !termo || `${l.numero} ${l.nome}`.toLowerCase().includes(termo))
    .sort((a, b) => a.apelido.localeCompare(b.apelido, "pt", { sensitivity: "base" }));
  const vazio = falhou ? "Não foi possível carregar a lista" : !lido ? "" : !lista.length ? `Não há lista guardada do ${semestre}º Semestre de ${ano}` : "Nenhum estudante encontrado";

  return (
    <div className="w-full space-y-6">
      <div className="lg:sticky lg:top-16 z-20 -mx-4 sm:-mx-5 -mt-4 sm:-mt-5 bg-navy-50 border-b border-navy-100 !px-4 sm:!px-5 !py-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Select aria-label="Ano" className="esj-field" value={String(ano)} onChange={(e) => setAno(Number(e.target.value))}>
          {anos.map((a) => (
            <option key={a} value={a}>Ano {a}</option>
          ))}
        </Select>
        <Select aria-label="Semestre" className="esj-field" value={String(semestre)} onChange={(e) => setSemestre(Number(e.target.value))}>
          <option value="1">1º Semestre</option>
          <option value="2">2º Semestre</option>
        </Select>
        <Select aria-label="Situação" className="esj-field" value={situacao} onChange={(e) => setSituacao(e.target.value)}>
          <option value="">Situação</option>
          {SITUACOES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Select>
        <Select aria-label="Propinas" className="esj-field" value={propina} onChange={(e) => setPropina(e.target.value)}>
          <option value="">Propinas</option>
          {(["pago", "falta", "analise", "recusado"] as const).map((p) => (
            <option key={p} value={p}>{NOME_ESTADO[p]}</option>
          ))}
        </Select>
        <input aria-label="Pesquisa" className="esj-field campo-busca" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome ou número" />
      </div>

      {!visiveis.length ? (
        <div className="gestao-list-card px-5 py-8 text-center text-navy-900/50 text-xs">{vazio}</div>
      ) : (
        <div className="gestao-list-card !overflow-x-auto">
          <table className="pauta-tabela w-full min-w-[880px] text-[11px] [&_tr>*:nth-child(-n+2)]:border-r [&_tr>*]:border-[#d7e1ec] [&_tr>*]:!px-1.5 [&_tr>*:not(:nth-child(3))]:w-px">
            <thead>
              <tr className="gestao-list-header text-left">
                {["#", "Nº", "Nome completo", "Curso", "Regime", "Ano", "Estado", "Situação", "Propinas", "Acções"].map((c) => (
                  <th key={c} className={`px-1 py-2 whitespace-nowrap${c === "#" ? " col-n" : ""}${c === "Acções" ? " !text-center" : ""}`}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visiveis.map((l, i) => (
                <tr key={l.numero} className={`gestao-list-row [&.gestao-list-row]:text-[11px] ${i % 2 ? "[&.gestao-list-row]:bg-[#f6f9fc]" : "[&.gestao-list-row]:bg-white"}`}>
                  <td className="px-1 py-2 text-center font-mono text-navy-900/40">{i + 1}</td>
                  <td className="px-1 py-2 font-mono font-bold text-sky whitespace-nowrap">{l.numero}</td>
                  <td className="px-1 py-2 text-navy-900 whitespace-nowrap">{apelidoNome(l.nome)}</td>
                  <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{codigoCurso(CURSOS_DOCENCIA.find((c) => c.slug === l.curso)?.titulo ?? l.curso) || "—"}</td>
                  <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{REGIMES[l.regime] || "—"}</td>
                  <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{l.ano ? `${l.ano}º` : "—"}</td>
                  <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{l.real?.ponto ?? "—"}</td>
                  <td className={`px-1 py-2 whitespace-nowrap font-semibold ${l.real?.regular ? "text-leaf" : "text-crimson"}`}>{l.real?.regular ? "Regularizado" : "Não regularizado"}</td>
                  <td className={`px-1 py-2 whitespace-nowrap font-semibold ${COR[l.estado] ?? "text-crimson"}`}>
                    {NOME_ESTADO[l.estado]}
                    {l.valor && <span className="ml-1 font-normal text-navy-900/70">{l.valor}</span>}
                  </td>
                  <td className="px-1 py-0 !text-center whitespace-nowrap">
                    <button type="button" onClick={() => abrirFicha(l.numero)} className="text-[11px] font-bold text-sky hover:underline">VER</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
