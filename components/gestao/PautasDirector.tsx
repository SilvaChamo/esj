"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { Upload, X } from "lucide-react";
import { listarNotasDaPauta, listarTodasAsPautas, type PautaResumo } from "@/lib/notas";
import { pdfDaPauta } from "@/lib/pauta-pdf";
import { ANO_LECTIVO } from "@/lib/admissao";
import { TIPOS, tituloDoCurso } from "@/components/gestao/PautasAcademicas";

const chave = (p: PautaResumo) => [p.curso, p.regime, p.tipoPauta, p.cadeiraCodigo].join("|");
const detalhe = (p: PautaResumo) =>
  `${tituloDoCurso(p.curso)} · ${p.regime === "diurno" ? "Diurno" : "Pós-laboral"} · ${p.ano}º ano · ${p.semestre}º sem · ${p.total} estudantes`;

/** O que o Director Pedagógico vê: as pautas (por aprovar primeiro); ao abrir, o PDF. */
export default function PautasDirector({
  onAction,
  podeAprovar = true,
  soPublicadas,
}: {
  onAction: (m: string) => void;
  podeAprovar?: boolean;
  soPublicadas?: boolean;
}) {
  const [pautas, setPautas] = useState<PautaResumo[] | null>(null);
  const [aberta, setAberta] = useState<{ pauta: PautaResumo; url: string } | null>(null);
  const [busy, setBusy] = useState("");
  // Imagem da assinatura do Director: encaixa-se no canto inferior direito da pauta
  const [assinatura, setAssinatura] = useState<string | null>(null);
  useEffect(() => {
    if (!podeAprovar) return;
    fetch("/api/documentos-direccao?assinatura=1")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setAssinatura(d?.imagem ?? null))
      .catch(() => {});
  }, [podeAprovar]);

  const carregar = () => {
    listarTodasAsPautas()
      .then((r) => setPautas((r ?? []).filter((p) => !soPublicadas || p.publicadas >= p.total).sort((a, b) => Number(a.publicadas >= a.total) - Number(b.publicadas >= b.total))))
      .catch(() => {
        setPautas([]);
        onAction("Não foi possível carregar as pautas");
      });
  };

  useEffect(carregar, []); // eslint-disable-line react-hooks/exhaustive-deps

  const fechar = () => {
    if (aberta) URL.revokeObjectURL(aberta.url);
    setAberta(null);
  };

  const abrir = async (p: PautaResumo, assin: string | null = assinatura) => {
    setBusy(chave(p));
    try {
      const logo = await fetch("/esj-logo-mark.png").then((r) => r.arrayBuffer());
      const blob = await pdfDaPauta(
        { titulo: TIPOS[p.tipoPauta], curso: tituloDoCurso(p.curso), cadeira: p.cadeiraNome, ano: p.ano, semestre: p.semestre, regime: p.regime, anoLectivo: ANO_LECTIVO },
        await listarNotasDaPauta(p),
        logo,
        podeAprovar ? assin : null
      );
      if (aberta) URL.revokeObjectURL(aberta.url);
      setAberta({ pauta: p, url: URL.createObjectURL(blob) });
    } catch {
      onAction("Não foi possível abrir a pauta");
    } finally {
      setBusy("");
    }
  };

  const carregarAssinatura = (e: ChangeEvent<HTMLInputElement>) => {
    const ficheiro = e.target.files?.[0];
    e.target.value = "";
    if (!ficheiro || !aberta) return;
    const leitor = new FileReader();
    leitor.onload = async () => {
      const imagem = String(leitor.result);
      const res = await fetch("/api/documentos-direccao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "assinatura", imagem }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return onAction(data.error || "Não foi possível guardar a assinatura");
      setAssinatura(imagem);
      onAction("Assinatura guardada");
      void abrir(aberta.pauta, imagem);
    };
    leitor.readAsDataURL(ficheiro);
  };

  const aprovar = async (p: PautaResumo) => {
    setBusy(chave(p));
    try {
      const res = await fetch("/api/gestao-notas-publicar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ curso: p.curso, cadeiraCodigo: p.cadeiraCodigo, regime: p.regime, tipoPauta: p.tipoPauta, publicado: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Falha ao aprovar");
      onAction(`${TIPOS[p.tipoPauta]} de ${p.cadeiraCodigo} aprovada`);
      fechar();
      carregar();
    } catch (e) {
      onAction(e instanceof Error ? e.message : "Falha ao aprovar");
    } finally {
      setBusy("");
    }
  };

  return (
    <div>
      {!podeAprovar && !soPublicadas && <p className="mb-3 text-xs text-navy-900/55">Só o Director Pedagógico pode aprovar pautas</p>}
      {!pautas ? (
        <p className="text-sm text-navy-900/50">A carregar…</p>
      ) : pautas.length === 0 ? (
        <p className="text-sm text-navy-900/50">{soPublicadas ? "Ainda não há pautas publicadas" : "Ainda não há pautas com notas lançadas"}</p>
      ) : (
        <ul className="divide-y divide-navy-100 border border-navy-100">
          {pautas.map((p) => (
            <li key={chave(p)} className="odd:bg-white even:bg-[#f6f7f7]">
              <button type="button" disabled={Boolean(busy)} onClick={() => void abrir(p)} className="flex w-full flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3 px-4 py-3 text-left disabled:opacity-60">
                <span className="min-w-0">
                <span className="block font-semibold text-sm text-navy-900">
                  {p.cadeiraNome} <span className="font-mono text-xs text-navy-900/45">({p.cadeiraCodigo})</span>
                </span>
                <span className="block text-xs text-navy-900/55 mt-0.5">
                  {TIPOS[p.tipoPauta]} · {detalhe(p)}
                </span>
                </span>
                <span className={`shrink-0 whitespace-nowrap text-xs font-bold ${p.publicadas < p.total ? "text-amber-600" : "text-leaf"}`}>
                  {p.publicadas < p.total ? "Por aprovar" : "Aprovada"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {aberta && (
        <div className="fixed inset-0 z-[200] bg-black/50 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-5xl h-[92vh] bg-white flex flex-col" role="dialog" aria-modal="true" aria-label={aberta.pauta.cadeiraNome}>
            <div className="flex items-center justify-end gap-3 border-b border-navy-100 px-3 py-2">
              <div className="flex items-center gap-2">
                {podeAprovar && (
                  <label className="h-9 inline-flex cursor-pointer items-center gap-2 whitespace-nowrap border border-navy-100 px-4 text-xs font-bold text-navy-900">
                    <Upload size={14} />
                    {assinatura ? "Mudar assinatura" : "Carregar assinatura"}
                    <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={carregarAssinatura} />
                  </label>
                )}
                {podeAprovar && aberta.pauta.publicadas < aberta.pauta.total && (
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => void aprovar(aberta.pauta)}
                  className="h-9 whitespace-nowrap bg-navy-900 px-4 text-xs font-bold text-white disabled:opacity-50"
                >
                  Aprovar pauta
                </button>
                )}
                <button type="button" onClick={fechar} aria-label="Fechar" className="h-9 w-9 flex items-center justify-center border border-navy-100 text-navy-900">
                  <X size={16} />
                </button>
              </div>
            </div>
            {/* Sem barra do leitor: no painel as pautas vêem-se, não se baixam */}
            <iframe src={`${aberta.url}#toolbar=0&navpanes=0`} title={aberta.pauta.cadeiraNome} className="flex-1 w-full" />
          </div>
        </div>
      )}
    </div>
  );
}
