"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import PautaPapel from "@/components/PautaPapel";
import ListaPautas, { chavePauta } from "@/components/ListaPautas";
import { TIPOS, tituloDoCurso } from "@/components/gestao/PautasAcademicas";
import { pdfDaPauta } from "@/lib/pauta-pdf";
import { ANO_LECTIVO } from "@/lib/admissao";
import type { NotaEstudante, PautaResumo } from "@/lib/notas";
import type { CursoDocenciaSlug } from "@/lib/docencia";
import type { RegimeCurso } from "@/lib/curriculo";

type Dados = { linhas: NotaEstudante[]; imagens: string[]; assinaturas: Record<string, number>; assinaturasDocente: Record<string, number> };

/** Pautas de fim de cadeira já aprovadas: a lista, e cada uma com a turma toda */
export default function PautasEstudante({ curso, regime }: { curso: CursoDocenciaSlug; regime: RegimeCurso }) {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState("");
  const [aberta, setAberta] = useState<PautaResumo | null>(null);

  useEffect(() => {
    setDados(null);
    setErro("");
    setAberta(null);
    fetch("/api/pauta-final", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ curso, regime, porTipo: true }) })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) return setErro(json.error || "Não foi possível abrir as pautas");
        setDados(json);
      })
      .catch(() => setErro("Não foi possível abrir as pautas"));
  }, [curso, regime]);

  if (erro) return <div className="bg-white border border-navy-100 p-8 text-center text-sm font-bold text-navy-900" role="alert">{erro}</div>;
  if (!dados) return <div className="bg-white border border-navy-100 p-8 text-center text-sm text-navy-900/60">A carregar pautas…</div>;

  const porPauta = new Map<string, PautaResumo>();
  const linhasDe = (p: PautaResumo) => dados.linhas.filter((l) => l.tipoPauta === p.tipoPauta && l.cadeiraCodigo === p.cadeiraCodigo);
  for (const l of dados.linhas) {
    const p: PautaResumo = { curso: l.curso, regime: l.regime, tipoPauta: l.tipoPauta, cadeiraCodigo: l.cadeiraCodigo, cadeiraNome: l.cadeiraNome, ano: l.ano, semestre: l.semestre, total: 0, publicadas: 0, anoLectivo: ANO_LECTIVO, assinadaEm: null };
    const actual = porPauta.get(chavePauta(p)) ?? p;
    actual.total += 1;
    actual.publicadas += 1;
    porPauta.set(chavePauta(p), actual);
  }
  const pautas = Array.from(porPauta.values()).sort((a, b) => a.ano - b.ano || a.semestre - b.semestre || a.cadeiraCodigo.localeCompare(b.cadeiraCodigo));

  if (!aberta)
    return pautas.length ? (
      <div className="bg-white border border-navy-100 p-[20px]">
        <ListaPautas pautas={pautas} onAbrir={setAberta} />
      </div>
    ) : (
      <div className="bg-white border border-navy-100 p-8 text-center text-sm text-navy-900/60">Ainda não há pautas finais aprovadas</div>
    );

  const linhas = linhasDe(aberta);
  const pdf = async () => {
    const logo = await fetch("/esj-logo-mark.png").then((r) => r.arrayBuffer());
    return URL.createObjectURL(
      await pdfDaPauta(
        { titulo: TIPOS[aberta.tipoPauta], curso: tituloDoCurso(aberta.curso), cadeira: aberta.cadeiraNome, ano: aberta.ano, semestre: aberta.semestre, regime: aberta.regime, anoLectivo: ANO_LECTIVO },
        linhas,
        logo,
        null,
        true
      )
    );
  };
  const baixar = async () => {
    const a = document.createElement("a");
    a.href = await pdf();
    a.download = `${TIPOS[aberta.tipoPauta]} - ${aberta.cadeiraNome}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  // Imprime o mesmo PDF sem sair do painel
  const imprimir = async () => {
    const quadro = document.createElement("iframe");
    quadro.style.display = "none";
    quadro.src = await pdf();
    quadro.onload = () => quadro.contentWindow?.print();
    document.body.appendChild(quadro);
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <button type="button" onClick={() => setAberta(null)} className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-sky hover:underline">
          <ArrowLeft size={14} />
          Voltar às pautas
        </button>
        <button type="button" onClick={() => void imprimir()} className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded bg-navy-900 px-4 text-xs font-bold text-white">
          <Printer size={16} />
          Imprimir
        </button>
      </div>
      <div className="border border-navy-100 bg-white">
        <PautaPapel
          titulo={TIPOS[aberta.tipoPauta]}
          curso={tituloDoCurso(aberta.curso)}
          cadeiras={[{ codigo: aberta.cadeiraCodigo, nome: aberta.cadeiraNome }]}
          cadeiraCodigo={aberta.cadeiraCodigo}
          onCadeira={() => {}}
          ano={aberta.ano}
          semestre={aberta.semestre}
          regime={aberta.regime}
          linhas={linhas}
          fecharDevedores
          onBaixar={() => void baixar()}
          carimbo={dados.imagens[dados.assinaturas[aberta.cadeiraCodigo]] ?? null}
          assinaturaDocente={dados.imagens[dados.assinaturasDocente[aberta.cadeiraCodigo]] ?? null}
        />
      </div>
    </div>
  );
}
