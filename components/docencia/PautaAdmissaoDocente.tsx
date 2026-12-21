"use client";

import { useCallback, useEffect, useState } from "react";
import CampoNotaAdmissao from "@/components/docencia/CampoNotaAdmissao";
import {
  CURSOS_POR_NIVEL,
  REGIME_LABEL,
  REGIMES,
  classificacao,
  corResultado,
  formatNota,
  mediaFinal,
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
  updated_at: string;
};

export default function PautaAdmissaoDocente() {
  const [curso, setCurso] = useState(CURSOS_POR_NIVEL.Licenciatura[0].nome);
  const [regime, setRegime] = useState<Regime>(REGIMES[0]);
  const [linhas, setLinhas] = useState<Linha[] | null>(null);
  const [erro, setErro] = useState("");
  // Disciplinas do exame que este docente lecciona (o servidor só envia essas)
  const [campos, setCampos] = useState<("nota_portugues" | "nota_historia")[]>([]);

  const carregar = useCallback(async () => {
    const res = await fetch(`/api/docencia-admissao?${new URLSearchParams({ curso, regime })}`).catch(() => null);
    const json = await res?.json().catch(() => null);
    if (!res?.ok) return setErro(json?.error || "Não foi possível carregar a pauta");
    setErro("");
    setCampos(json.campos);
    setLinhas(json.linhas);
  }, [curso, regime]);

  useEffect(() => {
    setLinhas(null);
    void carregar();
  }, [carregar]);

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
          />
        </div>
        <p className="flex flex-wrap justify-between gap-2 px-4 py-3 border-b border-navy-100 text-xs font-bold text-navy-900">
          <span>{linhas ? `${linhas.length} candidato${linhas.length === 1 ? "" : "s"}` : "A carregar…"}</span>
          {data && <span>Data da pauta: {new Date(data).toLocaleDateString("pt-PT")}</span>}
        </p>
        {linhas && linhas.length > 0 && (
          <div className="overflow-x-auto">
            <table className="pauta-tabela w-full min-w-[720px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-cream/70 border-b border-navy-100 text-[11px] font-bold uppercase tracking-wider text-navy-900/70">
                  {["Nº", "Apelido", "Nome", ...campos.map((c) => (c === "nota_portugues" ? "Português (50%)" : "História (50%)")), ...(campos.length === 2 ? ["Média final", "Resultado"] : [])].map((t, k) => (
                    <th key={t} className={k < 3 ? "px-2 py-2.5 whitespace-nowrap border-r border-navy-100/60" : "px-3 py-2.5 text-center"}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100">
                {linhas.map((l, i) => {
                  const media = mediaFinal(Number(l.nota_portugues ?? 0), Number(l.nota_historia ?? 0));
                  const resultado = classificacao(media);
                  return (
                    <tr key={l.id} className={i % 2 === 1 ? "bg-slate-100/70" : "bg-white"}>
                      <td className="px-2 py-2 text-center text-navy-900/50 font-mono border-r border-navy-100/60">{i + 1}</td>
                      <td className="px-2 py-2 text-[11px] font-semibold text-navy-900 uppercase border-r border-navy-100/60">{l.apelido}</td>
                      <td className="px-2 py-2 text-navy-900 border-r border-navy-100/60">{l.nome}</td>
                      {campos.map((campo) => (
                        <td key={campo} className="px-3 py-2">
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
                      {campos.length === 2 && (
                        <>
                          <td className="px-3 py-2 text-center font-semibold text-navy-900 tabular-nums">{formatNota(media)}</td>
                          <td className={`px-3 py-2 text-center font-semibold ${corResultado(resultado).texto}`}>{resultado}</td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <AssinaturaDocente />
      </div>
    </>
  );
}
