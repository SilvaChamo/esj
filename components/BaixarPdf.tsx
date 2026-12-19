"use client";

import { Download } from "lucide-react";

const limpo = (v: string | number) => String(v).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Abre a pauta completa numa janela de impressão, onde se guarda como PDF (como a e-pauta do estudante) */
export default function BaixarPdf({
  titulo,
  colunas,
  linhas,
  className = "",
}: {
  titulo: string;
  colunas: string[];
  linhas: (string | number)[][];
  className?: string;
}) {
  const imprimir = () => {
    const janela = window.open("", "_blank");
    if (!janela) return window.alert("Permita as janelas novas para baixar o PDF");
    const celulas = (tag: string, valores: (string | number)[]) => valores.map((v) => `<${tag}>${limpo(v)}</${tag}>`).join("");
    janela.document.write(`<!doctype html><html lang="pt"><head><meta charset="utf-8"><title>${limpo(titulo)}</title><style>
      @page { size: A4 landscape; margin: 12mm; }
      body { font-family: Georgia, serif; color: #0c1d3b; margin: 0; padding: 16px; }
      h1 { font-size: 18px; margin: 0 0 4px; } h2 { font-size: 13px; margin: 0 0 12px; font-weight: normal; }
      table { width: 100%; border-collapse: collapse; font-size: 11px; }
      th, td { border: 1px solid #c9d2e3; padding: 5px 6px; text-align: left; }
      th { font-size: 12px; background: #0c1d3b; color: #fff; } tbody tr:nth-child(even) { background: #f3f4f8; }
      * { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    </style></head><body><h1>Escola Superior de Jornalismo</h1><h2>${limpo(titulo)}</h2>
    <table><thead><tr>${celulas("th", colunas)}</tr></thead><tbody>${linhas.map((l) => `<tr>${celulas("td", l)}</tr>`).join("")}</tbody></table></body></html>`);
    janela.document.close();
    janela.focus();
    janela.print();
  };

  return (
    <button type="button" onClick={imprimir} className={`inline-flex shrink-0 self-stretch items-center gap-1.5 whitespace-nowrap text-sm text-sky hover:underline ${className}`}>
      <Download size={14} />
      Baixar PDF
    </button>
  );
}
