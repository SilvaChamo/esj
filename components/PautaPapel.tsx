"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Download } from "lucide-react";
import { colunas } from "@/lib/pauta-pdf";
import { ANO_LECTIVO } from "@/lib/admissao";
import type { NotaEstudante } from "@/lib/notas";

// Aprovado a verde, reprovado/excluído a vermelho, o resto (em frequência, recorrência, bloqueado) a laranja
const corResultado = (r?: string) => (r === "Aprovado" ? "text-leaf" : r === "Reprovado" || r === "Excluído" ? "text-crimson" : "text-amber-600");

/** A pauta no ecrã igual ao modelo em papel (e ao PDF): mesmas colunas, mesmos valores, tudo centrado. */
export default function PautaPapel({
  curso,
  cadeiras,
  cadeiraCodigo,
  onCadeira,
  ano,
  semestre,
  regime,
  linhas,
  onBaixar,
  titulo = "Pauta final",
  carimbo,
  rodape,
  acaoCarimbo,
  acaoImagem,
  assinaturaDocente,
  semDirector = false,
  fecharDevedores = false,
}: {
  curso: string;
  cadeiras: { codigo: string; nome: string }[];
  cadeiraCodigo: string;
  onCadeira: (codigo: string) => void;
  ano: number;
  semestre: number;
  regime: "diurno" | "pos-laboral";
  linhas: NotaEstudante[];
  onBaixar?: () => void;
  titulo?: string;
  /** Imagem do carimbo com a assinatura do Director Pedagógico, no lugar da «Coordenação Pedagógica» */
  carimbo?: string | null;
  rodape?: ReactNode;
  /** O botão de carregar o carimbo, no lugar da assinatura da «Coordenação Pedagógica» */
  acaoCarimbo?: ReactNode;
  /** Botão (só o ícone) que aparece dentro da imagem do carimbo ao passar o rato */
  acaoImagem?: ReactNode;
  /** Imagem da assinatura do docente, à esquerda */
  assinaturaDocente?: string | null;
  /** Pautas que o Director não assina (frequência): fica só a do docente, à esquerda */
  semDirector?: boolean;
  /** As notas dos devedores saem a preto */
  fecharDevedores?: boolean;
}) {
  const cols = colunas(linhas.some((e) => e.exameNormal != null || e.exameRecorrencia != null)).filter((c) => c.titulo !== "%" && c.titulo !== "Obs.");
  const docente = linhas.find((e) => e.docenteNome)?.docenteNome ?? "";
  const [pesquisa, setPesquisa] = useState("");
  const actual = cadeiras.find((c) => c.codigo === cadeiraCodigo);
  const termo = pesquisa.trim().toLowerCase();
  const visiveis = linhas
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => !termo || `${e.nomeEstudante} ${e.numeroEstudante}`.toLowerCase().includes(termo));
  const entrega = linhas.map((e) => e.updatedAt).filter(Boolean).sort().pop();

  return (
    <div className="px-4 sm:px-8 py-6 text-black">
      <div className="text-center">
        <img src="/esj-logo-mark.webp" alt="Escola Superior de Jornalismo" className="mx-auto h-16 w-auto object-contain" />
        <p className="mt-2 text-[8px] min-[400px]:text-[9px] sm:text-[11px] font-bold tracking-widest text-sky">ESCOLA SUPERIOR DE JORNALISMO</p>
        <p className="text-[8px] min-[400px]:text-[9px] sm:text-[11px] font-bold tracking-widest text-navy-900/50">DIRECÇÃO CIENTÍFICO E PEDAGÓGICA</p>
        <p className="text-[8px] min-[400px]:text-[9px] sm:text-[11px] font-bold tracking-widest text-navy-900/50">DEPARTAMENTO PEDAGÓGICO</p>
        <p className="mt-2 font-serif text-lg sm:text-xl font-bold text-navy-900 leading-tight">{titulo}</p>
      </div>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-4 text-[9px] min-[380px]:text-[11px] sm:grid-cols-[1fr_auto_1fr] sm:items-start">
        <div className="space-y-0.5 sm:order-1 order-2">
          <p><strong>CURSO:</strong> {curso.toUpperCase()}</p>
          <p><strong>ANO LECTIVO:</strong> {ano}º ANO</p>
          <p><strong>DOCENTE:</strong> <span className="underline">{docente}</span></p>
        </div>

        <div className="col-span-2 sm:col-span-1 text-center font-bold sm:order-2 order-1">
          DISCIPLINA:
          {cadeiras.length <= 1 ? (
            <p className="mt-0.5 py-1 text-xs font-bold">{actual?.nome}</p>
          ) : (
          <Seletor aria="Disciplinas" opcoes={cadeiras.map((c) => ({ valor: c.codigo, nome: c.nome }))} valor={cadeiraCodigo} onChange={onCadeira} />
          )}
        </div>

        <div className="space-y-0.5 sm:order-3 order-3 justify-self-end">
          <p>ANO LECTIVO - {ANO_LECTIVO}</p>
          <p className="sm:pl-5">{semestre === 2 ? "II" : "I"} - SEMESTRE</p>
          <p className="sm:pl-6 underline">{regime === "diurno" ? "LABORAL" : "PÓS-LABORAL"}</p>
        </div>
      </div>

      <div className="pauta-papel-caixa mt-5 overflow-x-auto">
        <table className="pauta-papel w-full border-collapse">
          <thead>
            <tr>
              <th colSpan={cols.length} className="border border-navy-100 bg-slate-100 p-0 font-normal">
                <div className="flex items-center justify-between gap-3">
                  <input
                    type="search"
                    value={pesquisa}
                    onChange={(e) => setPesquisa(e.target.value)}
                    aria-label="Procurar pelo nome e número do estudante"
                    placeholder="Procurar pelo nome e número do estudante"
                    className="esj-field campo-busca !h-8 !text-xs !w-[360px] !max-w-full !border-0 !bg-transparent font-normal"
                  />
                  {onBaixar && (
                    <button type="button" onClick={onBaixar} className="mr-2 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm text-sky hover:underline">
                      <Download size={14} />
                      Baixar PDF
                    </button>
                  )}
                </div>
              </th>
            </tr>
            <tr>
              {cols.map((c, i) => (
                <th key={i} className={`border border-navy-100 bg-cream/70 px-1 py-1.5 ${c.titulo === "Resultado" ? "text-center" : "text-center"} text-[9px] sm:text-[10px] font-bold leading-tight`}>
                  {c.titulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visiveis.map(({ e, i }) => (
              <tr key={e.id} className={i % 2 === 1 ? "bg-slate-100/70" : "bg-white"}>
                {cols.map((c, k) => fecharDevedores && e.bloqueado && k > 2 && c.titulo !== "Resultado" ? (
                  <td key={k} aria-label="Nota fechada" className="border border-navy-100 bg-black" />
                ) : (
                  <td key={k} className={`border border-navy-100 px-1 py-1 text-[9px] sm:text-[10px] whitespace-nowrap ${c.titulo === "Resultado" ? "text-center" : c.centro ? "text-center" : "text-left"}`}>
                    {c.titulo === "Resultado" ? <span className={corResultado(e.resultado)}>{c.valor(e, i)}</span> : c.valor(e, i)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 grid gap-6 sm:grid-cols-2 text-[11px]">
        <div className="w-fit text-center sm:justify-self-start">
          <p>Assinatura do Docente</p>
          {assinaturaDocente && <img src={assinaturaDocente} alt="Assinatura do docente" className="mx-auto mt-2 h-36 w-56 object-contain" />}
          <div className={`mx-auto w-48 border-t border-black pt-1 ${assinaturaDocente ? "mt-1" : "mt-6"}`}>{docente}</div>
        </div>
        {!semDirector && (
          <div className="w-fit text-center sm:justify-self-end">
            <div className={`relative z-10 ${carimbo ? "-mb-14" : ""}`}>
              <p className="font-bold">Maputo, {entrega ? dataPorExtenso(entrega) : ""}</p>
              <p>O Chefe do Departamento Pedagógico</p>
            </div>
            {carimbo && (
              <div className="group relative mx-auto h-36 w-56">
                <img src={carimbo} alt="Carimbo e assinatura do Director Pedagógico" className="h-full w-full object-contain" />
                {acaoImagem && <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100 print:hidden">{acaoImagem}</div>}
              </div>
            )}
            {acaoCarimbo && <div className="mt-2 print:hidden">{acaoCarimbo}</div>}
            <div className={`mx-auto w-48 border-t border-black ${carimbo || acaoCarimbo ? "mt-1" : "mt-8"}`} />
          </div>
        )}
      </div>
      {rodape}
    </div>
  );
}

/** Selector com o nome e o chevron sempre à direita; a lista abre com a largura do botão. */
function Seletor({ aria, opcoes, valor, onChange }: { aria: string; opcoes: { valor: string; nome: string }[]; valor: string; onChange: (v: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const actual = opcoes.find((o) => o.valor === valor);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => !caixa.current?.contains(e.target as Node) && setAberto(false);
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);
  return (
    <div ref={caixa} className="relative mx-auto mt-0.5 w-[250px] max-w-full">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={aberto}
        onClick={() => setAberto((a) => !a)}
        className="relative block w-full border border-navy-100 py-1 pl-[15px] pr-[37px] text-center text-xs font-bold"
      >
        <span className="block truncate">{actual?.nome}</span>
        <ChevronDown size={16} className="absolute right-2.5 top-1/2 -translate-y-1/2" />
      </button>
      {aberto && (
        <div className="absolute left-1/2 top-full z-50 mt-1 w-full -translate-x-1/2 border border-navy-100 bg-white px-[15px] py-[10px] text-left font-normal shadow-lg">
          <ul role="listbox" aria-label={aria} className="max-h-64 overflow-y-auto">
            {opcoes.map((o) => (
              <li key={o.valor} role="option" aria-selected={o.valor === valor}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(o.valor);
                    setAberto(false);
                  }}
                  className={`block w-full whitespace-nowrap py-1 text-left text-xs hover:text-crimson ${o.valor === valor ? "font-bold text-crimson" : ""}`}
                >
                  {o.nome}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
/** «21 de Dezembro de 2026» */
export function dataPorExtenso(valor: string) {
  const d = new Date(valor);
  return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
}
