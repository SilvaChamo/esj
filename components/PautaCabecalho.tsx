import { ANO_LECTIVO } from "@/lib/admissao";

/** Cabeçalho das pautas no ecrã, com os mesmos dados do cabeçalho do PDF (e igual ao da pauta de admissão). */
export default function PautaCabecalho({
  titulo,
  curso,
  cadeira,
  ano,
  semestre,
  regime,
  docente,
}: {
  titulo: string;
  curso: string;
  cadeira?: string;
  ano?: number;
  semestre?: number;
  regime: "diurno" | "pos-laboral";
  docente?: string | null;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 min-w-0">
      <img src="/esj-logo-mark.webp" alt="Escola Superior de Jornalismo" className="h-16 w-16 object-contain rounded-sm shrink-0" />
      <div className="min-w-0">
        <h3 className="font-serif font-bold text-lg sm:text-xl text-navy-900 leading-tight">{titulo}</h3>
        <p className="text-[9px] font-bold tracking-widest text-sky">ESCOLA SUPERIOR DE JORNALISMO</p>
        <p className="text-[9px] font-bold tracking-widest text-navy-900/50">DIRECÇÃO CIENTÍFICO E PEDAGÓGICA · DEPARTAMENTO PEDAGÓGICO</p>
      </div>
      <div className="min-w-0 text-xs text-navy-900/70 space-y-0.5">
        <p>
          Ano lectivo {ANO_LECTIVO}
          {semestre ? ` · ${semestre}º Semestre` : ""} · {regime === "diurno" ? "Diurno (laboral)" : "Pós-laboral"}
        </p>
        <p>
          Curso: <strong>{curso}</strong>
          {ano ? ` · ${ano}º Ano` : ""}
          {cadeira ? <> · Disciplina: <strong>{cadeira}</strong></> : null}
          {docente ? <> · Docente: <strong>{docente}</strong></> : null}
        </p>
      </div>
    </div>
  );
}
