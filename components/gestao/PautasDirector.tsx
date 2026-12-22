"use client";

import { reduzirImagem } from "@/lib/imagem-assinatura";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ArrowLeft, Upload } from "lucide-react";
import { listarNotasDaPauta, listarTodasAsPautas, type NotaEstudante, type PautaResumo } from "@/lib/notas";
import PautaPapel from "@/components/PautaPapel";
import { ANO_LECTIVO } from "@/lib/admissao";
import { TIPOS, tituloDoCurso } from "@/components/gestao/PautasAcademicas";
import Select from "@/components/Select";

const chave = (p: PautaResumo) => [p.anoLectivo, p.curso, p.regime, p.tipoPauta, p.cadeiraCodigo].join("|");
const detalhe = (p: PautaResumo) =>
  `${tituloDoCurso(p.curso)} · ${p.regime === "diurno" ? "Laboral" : "Pós-laboral"} · ${p.ano}º ano · ${p.semestre}º sem · ${p.total} estudantes`;

/** O que o Director Pedagógico vê: as pautas (por aprovar primeiro); ao abrir, a pauta como no site, com o carimbo e a assinatura no fim. */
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
  const [aberta, setAberta] = useState<{ pauta: PautaResumo; linhas: NotaEstudante[] } | null>(null);
  const topo = useRef<HTMLDivElement>(null);
  // Separadores (por assinar / assinadas), ano lectivo (os anteriores são o arquivo) e filtros
  const [separador, setSeparador] = useState<"por-assinar" | "assinadas">("por-assinar");
  const [anoLectivo, setAnoLectivo] = useState(ANO_LECTIVO);
  const [fCurso, setFCurso] = useState("");
  const [fRegime, setFRegime] = useState("");
  const [fSemestre, setFSemestre] = useState("");
  const [busy, setBusy] = useState("");
  // Imagem do carimbo já com a assinatura do Director: fica no fim da pauta, em «Coordenação Pedagógica»
  const [assinatura, setAssinatura] = useState<string | null>(null);
  // Assinatura do docente da pauta aberta, para sair à esquerda
  const [assinaturaDocente, setAssinaturaDocente] = useState<string | null>(null);
  // Numa pauta por assinar a imagem só aparece depois de o Director a carregar nesta pauta
  const [carregouAgora, setCarregouAgora] = useState(false);
  useEffect(() => {
    if (!podeAprovar) return;
    fetch("/api/documentos-direccao?assinatura=1")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setAssinatura(d?.imagem ?? null))
      .catch(() => {});
  }, [podeAprovar]);

  const carregar = () => {
    listarTodasAsPautas()
      .then((r) => setPautas((r ?? []).filter((p) => (p.tipoPauta === "semestral" || p.tipoPauta === "exame_final") && (!soPublicadas || p.publicadas >= p.total)).sort((a, b) => Number(a.publicadas >= a.total) - Number(b.publicadas >= b.total))))
      .catch(() => {
        setPautas([]);
        onAction("Não foi possível carregar as pautas");
      });
  };

  useEffect(carregar, []); // eslint-disable-line react-hooks/exhaustive-deps

  const abrir = async (p: PautaResumo) => {
    setBusy(chave(p));
    try {
      const linhas = await listarNotasDaPauta(p);
      const docente = linhas.find((l) => l.docenteNome)?.docenteNome;
      setAssinaturaDocente(null);
      setCarregouAgora(false);
      if (docente) {
        fetch(`/api/docencia-assinatura?nome=${encodeURIComponent(docente)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => setAssinaturaDocente(d?.imagem ?? null))
          .catch(() => {});
      }
      setAberta({ pauta: p, linhas });
      setTimeout(() => topo.current?.scrollIntoView({ block: "start" }), 0);
    } catch {
      onAction("Não foi possível abrir a pauta");
    } finally {
      setBusy("");
    }
  };

  const carregarAssinatura = (e: ChangeEvent<HTMLInputElement>) => {
    const ficheiro = e.target.files?.[0];
    e.target.value = "";
    if (!ficheiro) return;
    const leitor = new FileReader();
    leitor.onload = async () => {
      const imagem = await reduzirImagem(String(leitor.result), ficheiro.type);
      if (!imagem) return onAction("Não foi possível ler a imagem");
      const res = await fetch("/api/documentos-direccao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "assinatura", imagem }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return onAction(data.error || "Não foi possível guardar o carimbo");
      setAssinatura(imagem);
      setCarregouAgora(true);
    };
    leitor.readAsDataURL(ficheiro);
  };

  const aprovar = async (p: PautaResumo) => {
    setBusy(chave(p));
    try {
      const res = await fetch("/api/gestao-notas-publicar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ curso: p.curso, cadeiraCodigo: p.cadeiraCodigo, regime: p.regime, tipoPauta: p.tipoPauta, anoLectivo: p.anoLectivo, publicado: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Falha ao aprovar");
      onAction(`${TIPOS[p.tipoPauta]} de ${p.cadeiraCodigo} aprovada`);
      setAberta(null);
      carregar();
    } catch (e) {
      onAction(e instanceof Error ? e.message : "Falha ao aprovar");
    } finally {
      setBusy("");
    }
  };

  const arquivo = anoLectivo !== ANO_LECTIVO;
  const separadorActivo = soPublicadas || arquivo ? "assinadas" : separador;
  const anos = Array.from(new Set([ANO_LECTIVO, ...(pautas ?? []).map((p) => p.anoLectivo)])).sort().reverse();
  const cursos = Array.from(new Set((pautas ?? []).map((p) => p.curso)));
  const visiveis = (pautas ?? [])
    .filter((p) => p.anoLectivo === anoLectivo)
    .filter((p) => (separadorActivo === "assinadas" ? p.publicadas >= p.total : p.publicadas < p.total))
    .filter((p) => (!fCurso || p.curso === fCurso) && (!fRegime || p.regime === fRegime) && (!fSemestre || String(p.semestre) === fSemestre))
    .sort((a, b) => (separadorActivo === "assinadas" ? (b.assinadaEm ?? "").localeCompare(a.assinadaEm ?? "") : 0));
  const filtro = "esj-field !h-9 !w-auto !text-xs";

  return (
    <div ref={topo}>
      {aberta ? (
        <div>
          <button type="button" onClick={() => setAberta(null)} className="mb-3 inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-sky hover:underline">
            <ArrowLeft size={14} />
            Voltar às pautas
          </button>
          <div className="border border-navy-100 bg-white">
            <PautaPapel
              titulo={TIPOS[aberta.pauta.tipoPauta]}
              curso={tituloDoCurso(aberta.pauta.curso)}
              cadeiras={[{ codigo: aberta.pauta.cadeiraCodigo, nome: aberta.pauta.cadeiraNome }]}
              cadeiraCodigo={aberta.pauta.cadeiraCodigo}
              onCadeira={() => {}}
              ano={aberta.pauta.ano}
              semestre={aberta.pauta.semestre}
              regime={aberta.pauta.regime}
              linhas={aberta.linhas}
              carimbo={podeAprovar && (aberta.pauta.publicadas >= aberta.pauta.total || carregouAgora) ? assinatura : null}
              acaoImagem={
                podeAprovar && aberta.pauta.publicadas < aberta.pauta.total && (
                  <label title="Substituir assinatura" className="inline-flex h-7 w-7 cursor-pointer items-center justify-center border border-navy-100 bg-white text-sky hover:text-crimson">
                    <Upload size={14} />
                    <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={carregarAssinatura} />
                  </label>
                )
              }
              assinaturaDocente={assinaturaDocente}
              acaoCarimbo={
                podeAprovar && !(aberta.pauta.publicadas >= aberta.pauta.total || carregouAgora) && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-[11px] text-sky hover:underline">
                    <Upload size={14} />
                    Carregar assinatura
                    <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={carregarAssinatura} />
                  </label>
                )
              }
              rodape={
                podeAprovar && aberta.pauta.publicadas < aberta.pauta.total && (
                  <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        disabled={Boolean(busy)}
                        onClick={() => (assinatura ? void aprovar(aberta.pauta) : onAction("Carregue primeiro o carimbo com a assinatura"))}
                        className="h-9 whitespace-nowrap bg-navy-900 px-4 text-xs font-bold text-white disabled:opacity-50"
                      >
                        Assinar e aprovar pauta
                      </button>
                  </div>
                )
              }
            />
          </div>
        </div>
      ) : (
      <>
      <div className="esj-separadores flex overflow-x-auto" role="tablist">
        {!soPublicadas &&
          ([["por-assinar", "Pautas por assinar"], ["assinadas", "Pautas assinadas"]] as const).map(([k, rotulo]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={separadorActivo === k}
              disabled={arquivo && k === "por-assinar"}
              onClick={() => setSeparador(k)}
              className={`esj-separador !mb-0 !border-b disabled:opacity-40 ${separadorActivo === k ? "esj-separador-activo !bg-white !border-b-white" : "!border-b-navy-100"}`}
            >
              {rotulo}
            </button>
          ))}
        <span className="min-w-0 flex-1 border-b border-navy-100" />
        <label className="flex items-center gap-2 whitespace-nowrap border-b border-navy-100 pb-1 pl-3 text-xs font-bold text-navy-900">
          Ano lectivo
          <Select aria-label="Ano lectivo" value={anoLectivo} onChange={(e) => setAnoLectivo(e.target.value)} className={filtro}>
            {anos.map((a) => (
              <option key={a} value={a}>{a === ANO_LECTIVO ? a : `${a} (arquivo)`}</option>
            ))}
          </Select>
        </label>
      </div>
      <div className="border border-t-0 border-navy-100 bg-white p-3">
      <div className="mb-3 flex flex-wrap gap-2">
        <Select aria-label="Curso" value={fCurso} onChange={(e) => setFCurso(e.target.value)} className={filtro}>
          <option value="">Todos os cursos</option>
          {cursos.map((c) => (
            <option key={c} value={c}>{tituloDoCurso(c)}</option>
          ))}
        </Select>
        <Select aria-label="Regime" value={fRegime} onChange={(e) => setFRegime(e.target.value)} className={filtro}>
          <option value="">Todos os regimes</option>
          <option value="diurno">Laboral</option>
          <option value="pos-laboral">Pós-laboral</option>
        </Select>
        <Select aria-label="Semestre" value={fSemestre} onChange={(e) => setFSemestre(e.target.value)} className={filtro}>
          <option value="">Todos os semestres</option>
          <option value="1">1º semestre</option>
          <option value="2">2º semestre</option>
        </Select>
      </div>
      {!podeAprovar && !soPublicadas && <p className="mb-3 text-xs text-navy-900/55">Só o Director Pedagógico pode aprovar pautas</p>}
      {!pautas ? (
        <p className="text-sm text-navy-900/50">A carregar…</p>
      ) : visiveis.length === 0 ? (
        <p className="text-sm text-navy-900/50">{separadorActivo === "assinadas" ? "Ainda não há pautas assinadas" : "Não há pautas por assinar"}</p>
      ) : (
        <ul className="divide-y divide-navy-100 border border-navy-100">
          {visiveis.map((p) => (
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
                  {p.publicadas < p.total ? "Por aprovar" : `Aprovada${p.assinadaEm ? ` a ${new Date(p.assinadaEm).toLocaleDateString("pt-PT")}` : ""}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      </div>
      </>
      )}
    </div>
  );
}
