"use client";

import { useEffect, useState } from "react";
import Select from "@/components/Select";
import SituacaoEstudantes from "@/components/gestao/SituacaoEstudantes";
import PropinasGestao from "@/components/gestao/PropinasGestao";
import { apelidoNome, codigoCurso, separarNome } from "@/lib/admissao";
import { CURSOS_DOCENCIA } from "@/lib/docencia";
import { semestreDeCalendario } from "@/lib/propinas";
import type { LinhaLista } from "@/lib/listas";

const SEPARADORES = ["1º Semestre", "2º Semestre", "Propinas", "Defenderam", "Não defenderam", "Situação"] as const;
const REGIMES: Record<string, string> = { diurno: "Laboral", "pos-laboral": "Pós-laboral" };

/** Cada ano lectivo com as listas por semestre (como ficaram) e o estado de hoje desses estudantes */
export default function AnosLectivos({ abrirFicha, onAction, onPendentes }: { abrirFicha: (numero: string) => void; onAction: (m: string) => void; onPendentes: (n: number) => void }) {
  const actual = semestreDeCalendario().anoLectivo;
  const [guardados, setGuardados] = useState<number[]>([]);
  const [ano, setAno] = useState(actual);
  const [separador, setSeparador] = useState<(typeof SEPARADORES)[number]>(semestreDeCalendario().semestre === 1 ? "1º Semestre" : "2º Semestre");
  const [semestres, setSemestres] = useState<Record<string, LinhaLista[]> | null>(null);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    fetch("/api/propinas?listas=1", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => setGuardados(j.anos))
      .catch(() => setFalhou(true));
  }, []);

  useEffect(() => {
    setSemestres(null);
    setFalhou(false);
    fetch(`/api/propinas?lista=${ano}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => setSemestres(j.semestres))
      .catch(() => setFalhou(true));
  }, [ano]);

  const anos = Array.from(new Set([actual, actual - 1, actual - 2, actual - 3, ...guardados])).sort((a, b) => b - a);
  const doAno = new Set(Object.values(semestres ?? {}).flat().map((l) => l.numero));
  const semestre = separador === "1º Semestre" ? "1" : separador === "2º Semestre" ? "2" : "";
  const linhas = (semestres?.[semestre] ?? [])
    .map((l) => ({ ...l, apelido: separarNome(l.nome).apelido }))
    .sort((a, b) => a.apelido.localeCompare(b.apelido, "pt", { sensitivity: "base" }));
  const vazio = falhou ? "Não foi possível carregar a lista" : !semestres ? "" : !doAno.size ? `Não há lista guardada de ${ano}` : semestre && !linhas.length ? `Não há lista guardada do ${separador} de ${ano}` : null;

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-40">
          <Select aria-label="Ano lectivo" className="esj-field" value={String(ano)} onChange={(e) => setAno(Number(e.target.value))}>
            {anos.map((a) => (
              <option key={a} value={a}>Ano {a}</option>
            ))}
          </Select>
        </div>
        <div className="esj-separadores flex max-w-full overflow-x-auto" role="tablist">
          {SEPARADORES.map((s) => (
            <button key={s} type="button" role="tab" aria-selected={separador === s} onClick={() => setSeparador(s)} className={`esj-separador whitespace-nowrap ${separador === s ? "esj-separador-activo" : ""}`}>
              {s}
            </button>
          ))}
        </div>
      </div>

      {vazio !== null ? (
        <div className="gestao-list-card px-5 py-8 text-center text-navy-900/50 text-xs">{vazio}</div>
      ) : semestre ? (
        <div className="gestao-list-card !overflow-x-auto">
          <table className="pauta-tabela w-full min-w-[960px] text-[11px] [&_tr>*:nth-child(-n+2)]:border-r [&_tr>*]:border-[#d7e1ec] [&_tr>*]:!px-1.5 [&_tr>*:not(:nth-child(3))]:w-px">
            <thead>
              <tr className="gestao-list-header text-left">
                {["#", "Nº", "Nome completo", "Curso", "Regime", "Ano", "Propinas", "Acções"].map((c) => (
                  <th key={c} className={`px-1 py-2 whitespace-nowrap${c === "#" ? " col-n" : ""}${c === "Acções" ? " !text-center" : ""}`}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {linhas.map((l, i) => (
                <tr key={l.numero} className={`gestao-list-row [&.gestao-list-row]:text-[11px] ${i % 2 ? "[&.gestao-list-row]:bg-[#f6f9fc]" : "[&.gestao-list-row]:bg-white"}`}>
                  <td className="px-1 py-2 text-center font-mono text-navy-900/40">{i + 1}</td>
                  <td className="px-1 py-2 font-mono font-bold text-sky whitespace-nowrap">{l.numero}</td>
                  <td className="px-1 py-2 text-navy-900 whitespace-nowrap">{apelidoNome(l.nome)}</td>
                  <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{codigoCurso(CURSOS_DOCENCIA.find((c) => c.slug === l.curso)?.titulo ?? l.curso) || "—"}</td>
                  <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{REGIMES[l.regime] || "—"}</td>
                  <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{l.ano ? `${l.ano}º` : "—"}</td>
                  <td className={`px-1 py-2 whitespace-nowrap font-semibold ${l.regularizado ? "text-leaf" : "text-crimson"}`}>{l.regularizado ? "Regularizado" : "Em falta"}</td>
                  <td className="px-1 py-0 !text-center whitespace-nowrap">
                    <button type="button" onClick={() => abrirFicha(l.numero)} className="text-[11px] font-bold text-sky hover:underline">VER</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : separador === "Propinas" ? (
        <PropinasGestao key={ano} vista="pagamentos" embutido so={doAno} onAction={onAction} onPendentes={onPendentes} />
      ) : (
        <SituacaoEstudantes key={`${ano}-${separador}`} embutido so={doAno} estado={separador === "Defenderam" ? "defendeu" : separador === "Não defenderam" ? "naodefendeu" : undefined} comEstado onAction={onAction} abrirFicha={abrirFicha} />
      )}
    </div>
  );
}
