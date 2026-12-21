"use client";

import { useCallback, useEffect, useState } from "react";
import CampoNotaAdmissao from "@/components/docencia/CampoNotaAdmissao";
import {
  CURSOS_POR_NIVEL,
  REGIME_LABEL,
  REGIMES,
  corResultado,
  formatNota,
  type Regime,
} from "@/lib/admissao";
import Select from "@/components/Select";
import PautaCabecalho from "@/components/PautaCabecalho";
import AssinaturaDocente from "@/components/docencia/AssinaturaDocente";

type Linha = {
  id: string;
  apelido: string;
  nome: string;
  nota_portugues?: number | string;
  nota_historia?: number | string;
  media: number;
  resultado: "Admitido" | "Suplente" | "Não admitido";
  updated_at: string;
};

export default function PautaAdmissaoDocente({ docente }: { docente?: string | null }) {
  const [curso, setCurso] = useState(CURSOS_POR_NIVEL.Licenciatura[0].nome);
  const [regime, setRegime] = useState<Regime>(REGIMES[0]);
  const [linhas, setLinhas] = useState<Linha[] | null>(null);
  const [erro, setErro] = useState("");
  const [juri, setJuri] = useState("");
  // Disciplinas do exame que este docente lecciona (o servidor só envia essas)
  const [campos, setCampos] = useState<("nota_portugues" | "nota_historia")[]>([]);

  const carregar = useCallback(async () => {
    const res = await fetch(`/api/docencia-admissao?${new URLSearchParams({ curso, regime })}`).catch(() => null);
    const json = await res?.json().catch(() => null);
    if (!res?.ok) return setErro(json?.error || "Não foi possível carregar a pauta");
    setErro("");
    setCampos(json.campos);
    setJuri(json.juri ?? "");
    setLinhas(json.linhas);
  }, [curso, regime]);

  useEffect(() => {
    setLinhas(null);
    void carregar();
  }, [carregar]);

  const guardarJuri = () =>
    void fetch("/api/docencia-admissao", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ juri, curso, regime }) }).then((r) => {
      if (!r.ok) setErro("Não foi possível guardar o número do júri");
    });

  const data = linhas?.reduce((m, l) => (l.updated_at > m ? l.updated_at : m), "");

  return (
    <>
      <div className="bg-white border border-navy-100 p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <label className="block">
          <span className="block text-xs font-bold text-navy-900 mb-1.5">Curso</span>
          <Select className="esj-field" value={curso} onChange={(e) => setCurso(e.target.value)}>
            {CURSOS_POR_NIVEL.Licenciatura.map((c) => (
              <option key={c.slug} value={c.nome}>{c.nome}</option>
            ))}
          </Select>
        </label>
        <label className="block">
          <span className="block text-xs font-bold text-navy-900 mb-1.5">Regime</span>
          <Select className="esj-field" value={regime} onChange={(e) => setRegime(e.target.value as Regime)}>
            {REGIMES.map((r) => (
              <option key={r} value={r}>{REGIME_LABEL[r]}</option>
            ))}
          </Select>
        </label>
      </div>

      {erro && <p className="text-sm font-semibold text-crimson">{erro}</p>}
      {linhas && campos.length === 0 && <p className="text-sm font-semibold text-navy-900/70">Não tem nenhuma disciplina do exame de admissão atribuída</p>}

      <div className="bg-white border border-navy-100 rounded-lg shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-navy-100">
          <PautaCabecalho
            titulo="Pauta de Admissão"
            curso={curso}
            cadeira={campos.length === 1 ? (campos[0] === "nota_portugues" ? "Português" : "História") : undefined}
            regime={regime === REGIMES[0] ? "diurno" : "pos-laboral"}
            docente={docente}
            juriEditavel={{ valor: juri, onChange: setJuri, onGuardar: guardarJuri }}
          />
        </div>
        <div className="px-5 py-3 border-b border-navy-100 flex items-center gap-3">
          {data && <span className="whitespace-nowrap text-xs font-bold text-navy-900">Data da pauta: {new Date(data).toLocaleDateString("pt-PT")}</span>}
          <span className="text-navy-900/50 font-sans font-normal text-xs ml-auto">
            {linhas ? `${linhas.length} candidato${linhas.length === 1 ? "" : "s"}` : "A carregar…"}
          </span>
        </div>
        {linhas && linhas.length > 0 && (
          <div className="overflow-x-auto">
            <table className="pauta-tabela w-full min-w-[720px] text-left text-[11px] border-collapse">
              <thead>
                <tr className="bg-cream border-b-2 border-navy-100 text-navy-900/70 text-[10px] font-bold uppercase tracking-wider">
                  <th className="p-2.5 text-center w-10 whitespace-nowrap">Nº</th>
                  <th className="p-2.5 whitespace-nowrap">Nome completo</th>
                  {campos.map((c) => (
                    <th key={c} className="p-2.5 text-center w-40 whitespace-nowrap">{c === "nota_portugues" ? "Português (50%)" : "História (50%)"}</th>
                  ))}
                  <th className="p-2.5 text-center w-28 whitespace-nowrap">Média final</th>
                  <th className="p-2.5 text-center w-36 whitespace-nowrap">Resultado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100 text-navy-900">
                {linhas.map((l, i) => {
                  return (
                    <tr key={l.id} className={`transition-colors hover:bg-sky/5 ${i % 2 === 1 ? "bg-slate-100/70" : "bg-white"}`}>
                      <td className="p-2 text-center font-mono text-navy-900/40 text-[13px] select-none">{i + 1}</td>
                      <td className="p-2 text-navy-900 whitespace-nowrap">{l.apelido.toUpperCase()}, {l.nome}</td>
                      {campos.map((campo) => (
                        <td key={campo} className="p-1.5 text-center">
                          <CampoNotaAdmissao
                            id={l.id}
                            campo={campo}
                            valor={l[campo] ?? ""}
                            rotulo={`${campo === "nota_portugues" ? "Português" : "História"} de ${l.nome} ${l.apelido}`}
                            onGravado={() => void carregar()}
                            onErro={setErro}
                          />
                        </td>
                      ))}
                      <td className="p-2 text-center font-mono font-bold text-[11px] tabular-nums">{formatNota(l.media)}</td>
                      <td className={`p-2 text-center whitespace-nowrap font-semibold ${corResultado(l.resultado).texto}`}>{l.resultado}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <AssinaturaDocente nome={docente ?? undefined} />
      </div>
    </>
  );
}
