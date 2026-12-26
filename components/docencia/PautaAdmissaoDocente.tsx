"use client";

import { gravarCache, lerCache } from "@/lib/cache-local";
import { useCallback, useEffect, useState } from "react";
import CampoNotaAdmissao from "@/components/docencia/CampoNotaAdmissao";
import {
  CURSOS_POR_NIVEL,
  REGIME_LABEL,
  REGIMES,
  ANO_LECTIVO,
  corResultado,
  formatNota,
  type Regime,
} from "@/lib/admissao";
import Select from "@/components/Select";
import { repartirTurmas } from "@/lib/turma";
import PautaCabecalho from "@/components/PautaCabecalho";
import { dataPorExtenso } from "@/components/PautaPapel";

type Linha = {
  id: string;
  /** Número atribuído na pré-inscrição */
  numero?: string;
  apelido: string;
  nome: string;
  nota_portugues?: number | string;
  nota_historia?: number | string;
  media: number;
  resultado: "Admitido" | "Suplente" | "Não admitido";
  updated_at: string;
  sala: string;
};

const memoria = new Map<string, any>();

export default function PautaAdmissaoDocente({ docente, userId }: { docente?: string | null; userId: string | null }) {
  const [curso, setCurso] = useState(CURSOS_POR_NIVEL.Licenciatura[0].nome);
  const [regime, setRegime] = useState<Regime>(REGIMES[0]);
  const [linhas, setLinhas] = useState<Linha[] | null>(null);
  const [erro, setErro] = useState("");
  const [aActualizar, setAActualizar] = useState(false);
  const [juri, setJuri] = useState("");
  // Disciplinas do exame que este docente lecciona (o servidor só envia essas)
  const [campos, setCampos] = useState<("nota_portugues" | "nota_historia")[]>([]);

  const [cadeiraSel, setCadeiraSel] = useState("");
  const [turma, setTurma] = useState("");
  const [procura, setProcura] = useState("");
  const [editaveis, setEditaveis] = useState<string[]>([]);
  const cadeira = campos.find((c) => c === cadeiraSel) ?? campos.find((c) => editaveis.includes(c)) ?? campos[0];
  // A turma é a sala do exame; nenhuma pauta passa de 60
  const turmaDe = repartirTurmas((linhas ?? []).map((l) => l.sala));
  const turmas = [...new Set(turmaDe)].sort();
  const turmaActiva = turmas.includes(turma) ? turma : turmas[0] ?? "";
  const termo = procura.trim().toLowerCase();
  const visiveis = (linhas ?? []).filter((l, i) => (termo ? `${l.numero ?? ""} ${l.nome} ${l.apelido}`.toLowerCase().includes(termo) : turmaDe[i] === turmaActiva));

  const carregar = useCallback(async () => {
    const chave = `pauta:${userId}:admissao:${curso}:${regime}`;
    const mostrar = (json: any) => {
      setCampos(json.campos);
      setEditaveis(json.editaveis ?? []);
      setJuri(json.juri ?? "");
      setLinhas(json.linhas);
    };
    const res = await fetch(`/api/docencia-admissao?${new URLSearchParams({ curso, regime })}`).catch(() => null);
    const json = await res?.json().catch(() => null);
    if (!res?.ok) return setErro(json?.error || "Não foi possível carregar a pauta");
    setErro("");
    memoria.set(chave, json);
    gravarCache(chave, json);
    mostrar(json);
    setAActualizar(false);
  }, [curso, regime, userId]);

  // Ao voltar a uma pauta já vista, aparece logo e fica bloqueada até chegarem as notas actuais
  useEffect(() => {
    const chave = `pauta:${userId}:admissao:${curso}:${regime}`;
    const guardado = memoria.get(chave) ?? lerCache<any>(chave);
    setCampos(guardado?.campos ?? []);
    setEditaveis(guardado?.editaveis ?? []);
    setJuri(guardado?.juri ?? "");
    setLinhas(guardado?.linhas ?? null);
    setAActualizar(true);
    void carregar();
  }, [carregar, curso, regime, userId]);

  const guardarJuri = () =>
    void fetch("/api/docencia-admissao", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ juri, curso, regime }) }).then((r) => {
      if (!r.ok) setErro("Não foi possível guardar o número do júri");
    });

  const data = linhas?.reduce((m, l) => (l.updated_at > m ? l.updated_at : m), "");

  return (
    <>
      <div className="lg:sticky lg:top-16 z-20 -mx-4 sm:-mx-5 -mt-4 sm:-mt-5 bg-navy-50 border-b border-navy-100 !px-4 sm:!px-5 py-3 !pb-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <label className="block">
          <span className="block text-xs font-bold text-navy-900 mb-1.5">Curso</span>
          <Select className="esj-field" value={curso} onChange={(e) => setCurso(e.target.value)}>
            {CURSOS_POR_NIVEL.Licenciatura.map((c) => (
              <option key={c.slug} value={c.nome}>{c.nome}</option>
            ))}
          </Select>
        </label>
        <label className="block">
          <span className="block text-xs font-bold text-navy-900 mb-1.5">Cadeira</span>
          <Select className="esj-field" value={cadeira ?? ""} onChange={(e) => setCadeiraSel(e.target.value)}>
            {campos.map((c) => (
              <option key={c} value={c}>{c === "nota_portugues" ? "Português" : "História"}</option>
            ))}
          </Select>
        </label>
        <label className="block">
          <span className="block text-xs font-bold text-navy-900 mb-1.5">Turma</span>
          <Select className="esj-field" value={turmaActiva} onChange={(e) => setTurma(e.target.value)}>
            {turmas.map((t) => (
              <option key={t} value={t}>{t.length === 1 ? `Turma ${t}` : t}</option>
            ))}
          </Select>
        </label>
        <label className="block">
          <span className="block text-xs font-bold text-navy-900 mb-1.5">Ano</span>
          <Select className="esj-field" value={ANO_LECTIVO}>
            <option value={ANO_LECTIVO}>{ANO_LECTIVO}</option>
          </Select>
        </label>
        <label className="block">
          <span className="block text-xs font-bold text-navy-900 mb-1.5">Período</span>
          <Select className="esj-field" value={regime} onChange={(e) => setRegime(e.target.value as Regime)}>
            {REGIMES.map((r) => (
              <option key={r} value={r}>{REGIME_LABEL[r]}</option>
            ))}
          </Select>
        </label>
      </div>

      {erro && <p className="text-sm font-semibold text-crimson">{erro}</p>}
      {linhas && editaveis.length === 0 && <p className="text-sm font-semibold text-navy-900/70">Não tem nenhuma disciplina do exame de admissão atribuída</p>}

      <div className="bg-white border border-navy-100 rounded-lg shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-navy-100">
          <PautaCabecalho
            titulo="Pauta de Admissão"
            curso={curso}
            cadeira={cadeira ? (cadeira === "nota_portugues" ? "Português" : "História") : undefined}
            regime={regime === REGIMES[0] ? "diurno" : "pos-laboral"}
            juriEditavel={{ valor: juri, onChange: setJuri, onGuardar: guardarJuri }}
          />
        </div>
        <div className="px-5 py-3 border-b border-navy-100 flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            type="search"
            value={procura}
            onChange={(e) => setProcura(e.target.value)}
            aria-label="Procurar pelo nome do candidato"
            placeholder="Procurar pelo nome e número"
            className="esj-field campo-busca w-full sm:w-72 bg-white border border-navy-100 rounded px-3 text-xs text-navy-900 outline-none focus:border-sky"
          />
          <span className="text-navy-900/50 font-sans font-normal text-xs sm:ml-auto">
            {linhas ? `${visiveis.length} candidato${visiveis.length === 1 ? "" : "s"}` : ""}
          </span>
        </div>
        {linhas && linhas.length > 0 && (
          <fieldset disabled={aActualizar} className="overflow-x-auto min-w-0">
            <table className="pauta-tabela pauta-compacta pauta-docente w-full min-w-[720px] text-left text-[11px] border-collapse">
              <thead>
                <tr className="bg-cream border-b-2 border-navy-100 text-navy-900/70 text-[10px] font-bold uppercase tracking-wider">
                  <th className="col-n p-2.5 text-center w-10 whitespace-nowrap border-r border-navy-100">Nº</th>
                  <th className="p-2.5 w-px whitespace-nowrap border-r border-navy-100">Nº Candidato</th>
                  <th className="p-2.5 whitespace-nowrap">Nome completo</th>
                  {campos.filter((c) => c === cadeira).map((c) => (
                    <th key={c} className="p-2.5 text-center w-40 whitespace-nowrap">{c === "nota_portugues" ? "Português (50%)" : "História (50%)"}</th>
                  ))}
                  <th className="p-2.5 text-center w-28 whitespace-nowrap">Média final</th>
                  <th className="p-2.5 text-center w-36 whitespace-nowrap">Resultado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100 text-navy-900">
                {visiveis.map((l, i) => {
                  return (
                    <tr key={l.id} className={`transition-colors hover:bg-sky/5 ${i % 2 === 1 ? "bg-slate-100/70" : "bg-white"}`}>
                      <td className="p-2 text-center font-mono text-navy-900/40 text-[13px] select-none border-r border-navy-100">{i + 1}</td>
                      <td className="p-2 font-mono font-bold text-sky whitespace-nowrap border-r border-navy-100">{l.numero || "—"}</td>
                      <td className="p-2 text-navy-900 whitespace-nowrap">{l.apelido.toUpperCase()}, {l.nome}</td>
                      {campos.filter((c) => c === cadeira).map((campo) => (
                        <td key={campo} className="p-1.5 text-center">
                          {editaveis.includes(campo) ? (
                          <CampoNotaAdmissao
                            id={l.id}
                            campo={campo}
                            valor={l[campo] ?? ""}
                            rotulo={`${campo === "nota_portugues" ? "Português" : "História"} de ${l.nome} ${l.apelido}`}
                            onGravado={() => void carregar()}
                            onErro={setErro}
                          />
                          ) : (
                            <span className="tabular-nums">{l[campo] ?? "—"}</span>
                          )}
                        </td>
                      ))}
                      <td className="p-2 text-center font-semibold text-xs tabular-nums">{formatNota(l.media)}</td>
                      <td className={`p-2 text-center whitespace-nowrap font-semibold ${corResultado(l.resultado).texto}`}>{l.resultado}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </fieldset>
        )}
        <div className="flex justify-center sm:justify-start px-5 py-4">
          <div className="w-fit text-center text-[11px]">
            {data && <p className="font-bold">Maputo, {dataPorExtenso(data)}</p>}
            <p>Assinatura do Júri</p>
            <div className="mx-auto mt-10 w-48 border-t border-black pt-1">{juri && `Nº de júri: ${juri}`}</div>
          </div>
        </div>
      </div>
    </>
  );
}
