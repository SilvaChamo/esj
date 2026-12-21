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

type Linha = {
  id: string;
  apelido: string;
  nome: string;
  nota_portugues: number | string;
  nota_historia: number | string;
  updated_at: string;
};

export default function PautaAdmissaoDocente() {
  const [curso, setCurso] = useState(CURSOS_POR_NIVEL.Licenciatura[0].nome);
  const [regime, setRegime] = useState<Regime>(REGIMES[0]);
  const [linhas, setLinhas] = useState<Linha[] | null>(null);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    const res = await fetch(`/api/docencia-admissao?${new URLSearchParams({ curso, regime })}`).catch(() => null);
    const json = await res?.json().catch(() => null);
    if (!res?.ok) return setErro(json?.error || "Não foi possível carregar a pauta");
    setErro("");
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

      <div className="bg-white border border-navy-100">
        <p className="flex flex-wrap justify-between gap-2 px-4 py-3 border-b border-navy-100 text-xs font-bold text-navy-900">
          <span>{linhas ? `${linhas.length} candidato${linhas.length === 1 ? "" : "s"}` : "A carregar…"}</span>
          {data && <span>Data da pauta: {new Date(data).toLocaleDateString("pt-PT")}</span>}
        </p>
        {linhas && linhas.length > 0 && (
          <div className="overflow-x-auto">
            <table className="pauta-tabela w-full min-w-[720px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-cream/70 border-b border-navy-100 text-[11px] font-bold uppercase tracking-wider text-navy-900/70">
                  {["Nº", "Apelido", "Nome", "Português (50%)", "História (50%)", "Média final", "Resultado"].map((t, k) => (
                    <th key={t} className={k < 3 ? "px-2 py-2.5 whitespace-nowrap border-r border-navy-100/60" : "px-3 py-2.5 text-center"}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100">
                {linhas.map((l, i) => {
                  const media = mediaFinal(Number(l.nota_portugues), Number(l.nota_historia));
                  const resultado = classificacao(media);
                  return (
                    <tr key={l.id} className={i % 2 === 1 ? "bg-slate-100/70" : "bg-white"}>
                      <td className="px-2 py-2 text-center text-navy-900/50 font-mono border-r border-navy-100/60">{i + 1}</td>
                      <td className="px-2 py-2 text-[11px] font-semibold text-navy-900 uppercase border-r border-navy-100/60">{l.apelido}</td>
                      <td className="px-2 py-2 text-navy-900 border-r border-navy-100/60">{l.nome}</td>
                      {(["nota_portugues", "nota_historia"] as const).map((campo) => (
                        <td key={campo} className="px-3 py-2">
                          <CampoNotaAdmissao
                            id={l.id}
                            campo={campo}
                            valor={l[campo]}
                            rotulo={`${campo === "nota_portugues" ? "Português" : "História"} de ${l.nome} ${l.apelido}`}
                            onGravado={() => void carregar()}
                            onErro={setErro}
                          />
                        </td>
                      ))}
                      <td className="px-3 py-2 text-center font-semibold text-navy-900 tabular-nums">{formatNota(media)}</td>
                      <td className={`px-3 py-2 text-center font-semibold ${corResultado(resultado).texto}`}>{resultado}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
