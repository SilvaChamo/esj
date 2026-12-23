"use client";

import type { ReactNode } from "react";
import { ChevronDown, Eye, FileText, Trash2 } from "lucide-react";
import { labelTipoMaterial, type MaterialDocencia } from "@/lib/docencia";

/** Os materiais de uma cadeira, iguais no painel do docente e no do estudante; só o docente elimina. */
export default function CartaoMateriais({
  nome,
  materiais,
  aberto,
  onAlternar,
  direita,
  onVer,
  onEliminar,
}: {
  nome: string;
  materiais: MaterialDocencia[];
  aberto: boolean;
  onAlternar: () => void;
  direita: ReactNode;
  onVer: (m: MaterialDocencia) => void;
  onEliminar?: (m: MaterialDocencia) => void;
}) {
  return (
    <div className="bg-white border border-navy-100 rounded shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-navy-100 bg-navy-100/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <button type="button" onClick={onAlternar} aria-expanded={aberto} className="flex items-center gap-2 min-w-0 text-left">
          <ChevronDown size={18} className={`shrink-0 text-navy-900/60 transition-transform ${aberto ? "" : "-rotate-90"}`} />
          <h3 className="titulo-cadeira font-serif text-lg font-bold text-navy-900">{nome}</h3>
        </button>
        {direita}
      </div>

      {aberto && (
        <ListaMateriais materiais={materiais} onVer={onVer} onEliminar={onEliminar} />
      )}
    </div>
  );
}

export function ListaMateriais({
  materiais,
  onVer,
  onEliminar,
}: {
  materiais: MaterialDocencia[];
  onVer: (m: MaterialDocencia) => void;
  onEliminar?: (m: MaterialDocencia) => void;
}) {
  return (
    <ul className="divide-y divide-navy-100">
      {materiais.length === 0 && <li className="p-4 text-center text-sm text-navy-900/60">Nenhum material encontrado</li>}
      {materiais.map((m) => (
        <li key={m.id} className="p-5 hover:bg-cream/40 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="p-2.5 bg-sky/10 rounded text-sky shrink-0 mt-0.5">
              <FileText size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span className="px-2 py-0.5 bg-sky/10 text-sky text-[10px] font-bold uppercase tracking-wider rounded">
                  {labelTipoMaterial(m.tipo)}
                </span>
                {m.createdAt && (
                  <span className="text-[11px] text-navy-900/40">· {new Date(m.createdAt).toLocaleDateString("pt-PT")}</span>
                )}
              </div>
              <h4 className="font-serif text-base font-bold text-navy-900 leading-snug">{m.titulo}</h4>
              <p className="text-xs text-navy-900/55 mt-0.5">
                Partilhado por: <span className="font-medium text-navy-900/80">{m.autor || "Docente"}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 w-full md:w-auto border-t border-navy-100 pt-3 md:border-0 md:pt-0">
            <button
              type="button"
              onClick={() => onVer(m)}
              className="botao-card flex-1 md:flex-none justify-center inline-flex items-center gap-1.5 bg-navy-900 hover:bg-sky text-white text-xs font-bold px-3.5 py-2 rounded transition-colors"
            >
              <Eye size={14} />
              <span>Visualizar</span>
            </button>
            <a
              href={m.ficheiro}
              target="_blank"
              rel="noopener noreferrer"
              className="botao-card flex-1 md:flex-none justify-center inline-flex items-center gap-1.5 border border-navy-100 hover:border-sky text-navy-900 text-xs font-semibold px-3.5 py-2 rounded transition-colors"
            >
              <span>Baixar</span>
            </a>
            {onEliminar && (
              <button type="button" onClick={() => onEliminar(m)} title="Eliminar material" className="p-2 text-navy-900/40 hover:text-crimson transition-colors">
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
