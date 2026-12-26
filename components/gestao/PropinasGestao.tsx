"use client";

import { useEffect, useState } from "react";
import { Check, Download, Eye, FileText, MoreVertical, Printer, X } from "lucide-react";
import Select from "@/components/Select";
import { CURSOS_DOCENCIA } from "@/lib/docencia";
import { codigoCurso } from "@/lib/admissao";
import { separarNome } from "@/lib/admissao";
import { apelidoNome } from "@/lib/admissao";
import { listarSituacaoCompleta, type EstudanteSituacao } from "@/lib/situacao";
import { NOME_ESTADO, dataPt, descarregarFactura, nomeSemestres, semestresEmDivida, type RegistoPropina } from "@/lib/propinas";

type Linha = RegistoPropina & { numero: string };

const REGIMES = [
  { valor: "diurno", label: "Laboral" },
  { valor: "pos-laboral", label: "Pós-laboral" },
];
const ESTADOS = (["analise", "pago", "falta", "recusado"] as const).map((e) => ({ valor: e, label: NOME_ESTADO[e] }));
const COR = { pago: "text-leaf", falta: "text-crimson", recusado: "text-crimson", analise: "text-sky", "": "text-navy-900/40" };

/** Propinas por ano do curso: um estudante por linha; o que pagou nos anos anteriores fica no separador desse ano. */
/** Abre o comprovativo num quadro escondido e manda imprimir */
function imprimir(url: string) {
  const quadro = document.createElement("iframe");
  quadro.style.cssText = "position:fixed;width:0;height:0;border:0";
  quadro.onload = () => quadro.contentWindow?.print();
  quadro.src = url;
  document.body.appendChild(quadro);
}

type Vista = "pagamentos" | "confirmar" | "mpesa";

export default function PropinasGestao({ vista, onAction, onPendentes, so, embutido }: { vista: Vista; onAction: (m: string) => void; onPendentes: (n: number) => void; so?: Set<string>; embutido?: boolean }) {
  const [linhas, setLinhas] = useState<Linha[] | null>(null);
  const [alunos, setAlunos] = useState(new Map<string, EstudanteSituacao>());
  const [alunosLidos, setAlunosLidos] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const [curso, setCurso] = useState("");
  const [regime, setRegime] = useState("");
  const [estado, setEstado] = useState("");
  const [busca, setBusca] = useState("");
  const [ocupado, setOcupado] = useState("");
  const [anoSep, setAnoSep] = useState(1);
  const [menu, setMenu] = useState<{ linha: Linha; topo: number; direita: number } | null>(null);
  useEffect(() => {
    if (!menu) return;
    const fechar = () => setMenu(null);
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && fechar();
    window.addEventListener("keydown", tecla);
    window.addEventListener("scroll", fechar, true);
    window.addEventListener("resize", fechar);
    return () => {
      window.removeEventListener("keydown", tecla);
      window.removeEventListener("scroll", fechar, true);
      window.removeEventListener("resize", fechar);
    };
  }, [menu]);

  const ler = async () => {
    const res = await fetch("/api/propinas?todos=1", { cache: "no-store" }).catch(() => null);
    const corpo = await res?.json().catch(() => null);
    if (!res?.ok) onAction(corpo?.error || "Não foi possível ler as propinas");
    if (!res?.ok) setFalhou(true);
    setLinhas(corpo?.linhas ?? []);
    if (corpo?.linhas) onPendentes(corpo.linhas.filter((l: Linha) => l.estado === "analise").length);
  };

  useEffect(() => {
    void ler();
    listarSituacaoCompleta()
      .then((rows) => {
        setAlunos(new Map(rows.map((r) => [r.numero.toUpperCase(), r])));
        setAlunosLidos(true);
      })
      .catch(() => {
        setFalhou(true);
        onAction("Não foi possível ler os estudantes");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const decidir = async (l: Linha, accao: "confirmar" | "recusar") => {
    setOcupado(`${l.numero}-${l.ano}-${l.semestre}`);
    const res = await fetch("/api/propinas", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ numero: l.numero, ano: l.ano, semestre: l.semestre, accao }),
    }).catch(() => null);
    const corpo = await res?.json().catch(() => null);
    await ler();
    setOcupado("");
    const confirmado = corpo?.regularizado
      ? "Pagamento confirmado, situação regularizada"
      : corpo?.falhou
        ? "Pagamento confirmado, mas não foi possível actualizar a situação"
        : corpo?.emDivida?.length
        ? `Pagamento confirmado. Ainda por pagar: ${nomeSemestres(corpo.emDivida)}`
        : "Pagamento confirmado. Sem o ano do estudante, a situação não mudou";
    onAction(res?.ok ? (accao === "confirmar" ? confirmado : "Comprovativo recusado") : corpo?.error || "Não foi possível gravar");
  };

  // Notificações: o que espera pela secretaria e o relatório do que o M-Pesa cobrou sozinho
  const porConfirmar = (linhas ?? []).filter((l) => l.estado === "analise").sort((a, b) => a.data.localeCompare(b.data));
  const porMpesa = (linhas ?? []).filter((l) => l.estado === "pago" && l.metodo === "M-Pesa").sort((a, b) => b.data.localeCompare(a.data));

  const termo = busca.trim().toLowerCase();
  // Um estudante por número, esteja na lista de estudantes ou só nos pagamentos
  const numeros = Array.from(new Set(Array.from(alunos.keys()).concat((linhas ?? []).map((l) => l.numero)))).filter((n) => !so || so.has(n.toUpperCase()));
  // Semestres vencidos sem pagamento: são dívida, haja registo ou não
  const devidos = new Map(
    numeros.map((n) => {
      const aluno = alunos.get(n);
      return [n, aluno?.matricula === "activo" ? semestresEmDivida(aluno.ano, (linhas ?? []).filter((l) => l.numero === n)) ?? [] : []] as const;
    })
  );
  const doAno = (numero: string, ano: number) =>
    devidos.get(numero)!.some((d) => d.ano === ano) ||
    alunos.get(numero)?.ano === ano || (linhas ?? []).some((l) => l.numero === numero && l.ano === ano && l.estado);
  const visiveis = numeros
    .filter((numero) => doAno(numero, anoSep))
    .map((numero) => {
      const aluno = alunos.get(numero);
      const semestres = [1, 2].map((semestre) => linhas?.find((l) => l.numero === numero && l.ano === anoSep && l.semestre === semestre && l.estado));
      const falta = [1, 2].map((semestre) => devidos.get(numero)!.some((d) => d.ano === anoSep && d.semestre === semestre));
      return { numero, semestres, falta, completo: aluno?.nome ?? "", apelido: separarNome(aluno?.nome ?? "").apelido, curso: aluno?.curso ?? "", regime: aluno?.regime ?? "" };
    })
    .filter((a) => (!curso || a.curso === curso) && (!regime || a.regime === regime) && (!estado || a.semestres.some((l, i) => (l?.estado ?? (a.falta[i] ? "falta" : "")) === estado)))
    .filter((a) => !termo || `${a.numero} ${a.completo}`.toLowerCase().includes(termo))
    .sort(
      (a, b) =>
        Number(b.semestres.some((l) => l?.estado === "analise")) - Number(a.semestres.some((l) => l?.estado === "analise")) ||
        a.apelido.localeCompare(b.apelido, "pt", { sensitivity: "base" }) ||
        a.numero.localeCompare(b.numero)
    );

  const botao = "inline-flex items-center gap-1 h-6 whitespace-nowrap rounded border border-navy-100 bg-white px-2 text-[11px] font-semibold text-navy-900 hover:border-sky disabled:opacity-60";

  const avisos = (vista === "mpesa" ? porMpesa : porConfirmar)
    .map((l) => ({ ...l, aluno: alunos.get(l.numero) }))
    .filter((l) => (!curso || l.aluno?.curso === curso) && (!regime || l.aluno?.regime === regime) && (!estado || vista !== "pagamentos" || l.estado === estado))
    .filter((l) => !termo || `${l.numero} ${l.aluno?.nome ?? ""}`.toLowerCase().includes(termo));

  const ficheiroDe = (l: Linha) => `/api/propinas?numero=${encodeURIComponent(l.numero)}&ficheiro=${l.ano}-${l.semestre}`;

  const pesquisa = (classes: string) => (
    <input type="search" aria-label="Pesquisa" className={`esj-field campo-busca !w-full ${classes}`} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome ou número" />
  );

  // Espaços e letra do menu pequeno da conta (MenuUtilizador)
  const opcao = "flex w-full items-center gap-2.5 opcao-linha px-3 py-1 font-normal text-left text-navy-900 whitespace-nowrap hover:bg-navy-50 disabled:opacity-60";

  const accoes = (l: Linha, nome: string) => {
    const url = ficheiroDe(l);
    return (
      <>
        {l.comprovativo && (
          <>
            <a href={url} target="_blank" rel="noopener noreferrer" className="gestao-list-action" title="Ver" aria-label="Ver">
              <Eye size={14} />
            </a>
            <button type="button" onClick={() => imprimir(url)} className="gestao-list-action" title="Imprimir" aria-label="Imprimir">
              <Printer size={14} />
            </button>
            <a href={`${url}&baixar=1`} className="gestao-list-action" title="Baixar" aria-label="Baixar">
              <FileText size={14} />
            </a>
          </>
        )}
        {l.factura && (
          <button type="button" onClick={() => void descarregarFactura(l, { numero: l.numero, nome })} className="gestao-list-action" title="Factura" aria-label="Factura">
            <Download size={14} />
          </button>
        )}
      </>
    );
  };

  return (
    <div className="w-full space-y-6">
      {vista !== "confirmar" && (
        <div className={`${embutido ? "" : "lg:sticky lg:top-16 z-20 -mx-4 sm:-mx-5 -mt-4 sm:-mt-5 bg-navy-50 border-b border-navy-100 !px-4 sm:!px-5 !py-5"} grid gap-3 sm:grid-cols-3`}>
          {[
            { rotulo: "Curso", valor: curso, mudar: setCurso, todos: "Todos os cursos", opcoes: CURSOS_DOCENCIA.map((c) => ({ valor: c.slug as string, label: c.titulo })) },
            { rotulo: "Regime", valor: regime, mudar: setRegime, todos: "Todos os regimes", opcoes: REGIMES },
            { rotulo: "Estado", valor: estado, mudar: setEstado, todos: "Todos os estados", opcoes: ESTADOS },
          ].filter((f) => vista === "pagamentos" || f.rotulo !== "Estado").map((f) => (
            <div key={f.rotulo} className="min-w-0">
              <Select aria-label={f.rotulo} className="esj-field" value={f.valor} onChange={(e) => f.mudar(e.target.value)}>
                <option value="">{f.todos}</option>
                {f.opcoes.map((o) => (
                  <option key={o.valor} value={o.valor}>{o.label}</option>
                ))}
              </Select>
            </div>
          ))}
          {vista === "mpesa" && pesquisa("")}
        </div>
      )}

      {/* O separador activo abre para uma caixa; a lista fica dentro dela, com margem em toda a volta */}
      <div className={vista === "pagamentos" ? "sm:!mt-3" : vista === "confirmar" ? "!mt-[5px]" : ""}>
      {vista !== "mpesa" && (
        <div className="flex flex-wrap items-end">
          {vista === "pagamentos" ? (
            <div className="esj-separadores flex" role="tablist">
              {[1, 2, 3, 4].map((a) => (
                <button key={a} type="button" role="tab" aria-selected={anoSep === a} onClick={() => setAnoSep(a)} className={`esj-separador !mb-0 !border !border-b ${anoSep === a ? "esj-separador-activo !border-navy-100 !bg-white !border-b-white" : "!border-transparent !border-b-navy-100"}`}>
                  {a}º Ano
                </button>
              ))}
            </div>
          ) : (
            <div className="w-full sm:w-[252px] mb-[25px]">
              <Select aria-label="Curso" className="esj-field" value={curso} onChange={(e) => setCurso(e.target.value)}>
                <option value="">Todos os cursos</option>
                {CURSOS_DOCENCIA.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.titulo}</option>
                ))}
              </Select>
            </div>
          )}
          {/* No telemóvel a pesquisa passa para cima */}
          <div className={`order-first w-full flex justify-end sm:order-none sm:w-auto sm:flex-1 border-navy-100 ${vista === "pagamentos" ? "sm:border-b" : ""}`}>
            {pesquisa(vista === "pagamentos" ? "sm:!max-w-[368px] mb-2" : "sm:!max-w-[368px] mb-[25px]")}
          </div>
        </div>
      )}

      <div className={vista === "pagamentos" ? "border border-t-0 border-navy-100 bg-white p-[20px]" : ""}>
      {!linhas || !alunosLidos || (vista === "pagamentos" ? visiveis : avisos).length === 0 ? (
        <div className="gestao-list-card px-5 py-8 text-center text-navy-900/50 text-xs">
          {falhou ? "Não foi possível carregar as propinas" : !linhas || !alunosLidos ? "" : vista === "confirmar" ? "Não há comprovativos por confirmar" : vista === "mpesa" ? "Ainda não há pagamentos por M-Pesa" : "Nenhum estudante neste ano"}
        </div>
      ) : vista !== "pagamentos" ? (
        <div className="gestao-list-card overflow-x-auto">
          <table className="pauta-tabela lista-propinas w-full min-w-[960px] text-[11px] [&_tr>*:nth-child(-n+2)]:border-r [&_tr>*]:border-[#d7e1ec] [&_tr>*]:!px-2.5 [&_tr>*:not(:nth-child(3))]:w-px">
            <thead>
              <tr className="gestao-list-header text-left">
                {["#", "Nº", "Nome completo", ...(vista === "mpesa" ? ["Curso"] : []), "Semestre", "Valor", "Data", "Nº de referência", ...(vista === "confirmar" ? ["Acção"] : [])].map((c) => (
                  <th key={c} className={`px-1 py-2 whitespace-nowrap${c === "#" ? " col-n" : ""}`}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {avisos.map((l, i) => (
                <tr key={`${l.numero}-${l.ano}-${l.semestre}`} className={`gestao-list-row [&.gestao-list-row]:text-[11px] ${i % 2 ? "[&.gestao-list-row]:bg-[#f6f9fc]" : "[&.gestao-list-row]:bg-white"}`}>
                  <td className="px-1 py-2 text-center font-mono text-navy-900/40">{i + 1}</td>
                  <td className="px-1 py-2 font-mono font-bold text-sky whitespace-nowrap">{l.numero}</td>
                  {[
                    l.aluno?.nome ? apelidoNome(l.aluno.nome) : "",
                    // a mesma sigla da lista de candidaturas
                    ...(vista === "mpesa" ? [codigoCurso(CURSOS_DOCENCIA.find((x) => x.slug === l.aluno?.curso)?.titulo ?? "")] : []),
                    `${l.ano}º Ano · ${l.semestre}º Semestre`,
                    l.valor,
                    dataPt(l.data),
                    l.referencia,
                  ].map((texto, c) => (
                    <td key={c} className={`px-1 py-2 whitespace-nowrap ${c ? "text-navy-900/70" : "text-navy-900"}`}>{texto || "—"}</td>
                  ))}
                  {vista === "confirmar" && (
                    <td className="px-1 py-1 text-center whitespace-nowrap">
                      <button
                        type="button"
                        className="gestao-list-action"
                        title="Acções"
                        aria-label="Acções"
                        aria-haspopup="menu"
                        onClick={(e) => {
                          const b = e.currentTarget.getBoundingClientRect();
                          // ao lado dos três pontos; sobe se não couber em baixo (5 opções = 140px)
                          setMenu({ linha: l, topo: Math.min(b.top, window.innerHeight - 148), direita: window.innerWidth - b.left + 4 });
                        }}
                      >
                        <MoreVertical size={14} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="gestao-list-card overflow-x-auto">
          <table className="pauta-tabela lista-propinas w-full min-w-[960px] text-[11px] [&_tr>*:nth-child(-n+2)]:border-r [&_tr>*:nth-child(4)]:border-l [&_tr>*:nth-child(5)]:border-l [&_tr>*:nth-child(7)]:border-l [&_tr>*]:border-[#d7e1ec] [&_tr>*]:!px-[15px] [&_tr>*:first-child]:!px-2.5 [&_tr>*:not(:nth-child(3))]:w-px">
            <thead>
              <tr className="gestao-list-header text-left">
                {["#", "Nº", "Nome completo", "Regime", "1º Semestre", "Data", "2º Semestre", "Data"].map((c, i) => (
                  <th key={i} className={`px-1 py-2 whitespace-nowrap${c === "#" ? " col-n" : ""}`}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visiveis.map((a, i) => (
                <tr key={a.numero} className={`gestao-list-row [&.gestao-list-row]:text-[11px] ${i % 2 ? "[&.gestao-list-row]:bg-[#f6f9fc]" : "[&.gestao-list-row]:bg-white"}`}>
                  <td className="px-1 py-2 text-center font-mono text-navy-900/40">{i + 1}</td>
                  <td className="px-1 py-2 font-mono font-bold text-sky whitespace-nowrap">{a.numero}</td>
                  <td className="px-1 py-2 text-navy-900 whitespace-nowrap">{a.completo ? apelidoNome(a.completo) : "—"}</td>
                  <td className="px-1 py-2 text-navy-900/70 whitespace-nowrap">{REGIMES.find((r) => r.valor === a.regime)?.label || "—"}</td>
                  {a.semestres.flatMap((l, s) => {
                    const data = (
                      <td key={`data-${s}`} className={`px-1 py-2 whitespace-nowrap ${l?.data ? "text-navy-900/70" : "text-navy-900/40"}`}>{l?.data ? dataPt(l.data) : "—"}</td>
                    );
                    if (!l) return [<td key={s} className={`px-1 py-2 whitespace-nowrap ${a.falta[s] ? "font-semibold text-crimson" : "text-navy-900/40"}`}>{a.falta[s] ? NOME_ESTADO.falta : "—"}</td>, data];
                    return [
                      <td key={s} className="px-1 py-1 whitespace-nowrap">
                        <span className="inline-flex items-center gap-2" title={l.metodo || undefined}>
                          <span className={`font-semibold ${COR[l.estado]}`}>{NOME_ESTADO[l.estado]}</span>
                          <span className="text-navy-900/70">{l.valor}</span>
                          {l.estado !== "analise" && accoes(l, a.completo)}
                        </span>
                      </td>,
                      data,
                    ];
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </div>
      </div>

      {menu && (
        <>
          {/* margin 0: o intervalo entre blocos do painel empurrava o menu */}
          <div className="fixed inset-0 z-40" style={{ margin: 0 }} onClick={() => setMenu(null)} />
          <div role="menu" className="fixed z-50 border border-navy-100 bg-white rounded py-1 shadow-lg" style={{ top: menu.topo, right: menu.direita, margin: 0 }}>
            {menu.linha.comprovativo && (
              <>
                <a role="menuitem" href={ficheiroDe(menu.linha)} target="_blank" rel="noopener noreferrer" className={opcao} onClick={() => setMenu(null)}>
                  <Eye size={14} />
                  Ver
                </a>
                <button role="menuitem" type="button" className={opcao} onClick={() => { imprimir(ficheiroDe(menu.linha)); setMenu(null); }}>
                  <Printer size={14} />
                  Imprimir
                </button>
                <a role="menuitem" href={`${ficheiroDe(menu.linha)}&baixar=1`} className={opcao} onClick={() => setMenu(null)}>
                  <FileText size={14} />
                  Baixar
                </a>
              </>
            )}
            <button role="menuitem" type="button" className={`${opcao} !text-leaf`} onClick={() => { void decidir(menu.linha, "confirmar"); setMenu(null); }}>
              <Check size={14} />
              Confirmar
            </button>
            <button role="menuitem" type="button" className={`${opcao} !text-crimson`} onClick={() => { void decidir(menu.linha, "recusar"); setMenu(null); }}>
              <X size={14} />
              Recusar
            </button>
          </div>
        </>
      )}
    </div>
  );
}
