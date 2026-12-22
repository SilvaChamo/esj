"use client";

import { useEffect, useState } from "react";

type Registo = { ano: number; semestre: number; estado: "pago" | "falta" | ""; valor: string; recibo: string; data: string };

/** Historial de propinas por semestre, tal como a secretaria o regista na ficha; a situação é a da gestão. */
export default function Propinas({ regime, regularizado }: { regime: string; regularizado: boolean }) {
  const [registos, setRegistos] = useState<Registo[] | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    fetch("/api/propinas", { cache: "no-store" })
      .then(async (r) => {
        const corpo = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(corpo.error || "Não foi possível ler as propinas");
        setRegistos((corpo.registos as Registo[]).slice().sort((a, b) => a.ano - b.ano || a.semestre - b.semestre));
      })
      .catch((e) => setErro(e.message));
  }, []);

  return (
    <div className="bg-white border border-navy-100">
      <div className="bg-navy-100/60 border-b border-navy-100 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="titulo-cadeira font-serif font-bold text-navy-900">Historial de Propinas</h3>
          <p className="mt-0.5 text-xs text-navy-900/60">
            Propinas semestrais · Regime {regime === "pos-laboral" ? "Pós-Laboral" : "Laboral"}
          </p>
        </div>
        <span
          className={`h-9 inline-flex items-center whitespace-nowrap rounded border px-3 text-xs font-bold ${
            regularizado ? "border-leaf/30 bg-leaf/10 text-leaf" : "border-crimson/30 bg-crimson/10 text-crimson"
          }`}
        >
          {regularizado ? "Situação regularizada" : "Situação não regularizada"}
        </span>
      </div>

      {erro ? (
        <p role="alert" className="p-4 text-center text-sm text-crimson">{erro}</p>
      ) : !registos ? (
        <p className="p-4 text-center text-sm text-navy-900/60">A carregar pagamentos…</p>
      ) : registos.length === 0 ? (
        <p className="p-4 text-center text-sm text-navy-900/60">Ainda não há pagamentos registados</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs text-navy-900 border-collapse">
            <thead>
              <tr className="bg-cream/70 border-b border-navy-100 text-[13px] font-bold uppercase tracking-wider text-navy-900/70">
                <th className="px-3 py-2.5">Ano</th>
                <th className="px-3 py-2.5">Semestre</th>
                <th className="px-3 py-2.5 text-center">Valor</th>
                <th className="px-3 py-2.5 text-center">Recibo</th>
                <th className="px-3 py-2.5 text-center">Data</th>
                <th className="px-3 py-2.5 text-center">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-100">
              {registos.map((r, i) => (
                <tr key={`${r.ano}-${r.semestre}`} className={i % 2 ? "bg-slate-100/70" : "bg-white"}>
                  <td className="px-3 py-2">{r.ano}º Ano</td>
                  <td className="px-3 py-2">{r.semestre}º Semestre</td>
                  <td className="px-3 py-2 text-center">{r.valor || "—"}</td>
                  <td className="px-3 py-2 text-center">{r.recibo || "—"}</td>
                  <td className="px-3 py-2 text-center whitespace-nowrap">{r.data ? r.data.split("-").reverse().join("/") : "—"}</td>
                  <td className={`px-3 py-2 text-center font-semibold ${r.estado === "pago" ? "text-leaf" : r.estado === "falta" ? "text-crimson" : "text-navy-900/40"}`}>
                    {r.estado === "pago" ? "Pago" : r.estado === "falta" ? "Em falta" : "—"}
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
