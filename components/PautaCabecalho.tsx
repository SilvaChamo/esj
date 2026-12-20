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
  cadeira: string;
  ano?: number;
  semestre?: number;
  regime: "diurno" | "pos-laboral";
  docente?: string | null;
}) {
  return (
    <div className="flex items-center gap-4 min-w-0">
      <img src="/esj-logo-mark.webp" alt="Escola Superior de Jornalismo" className="h-16 w-16 object-contain rounded-sm shrink-0" />
      <div className="min-w-0">
        <p className="text-[9px] font-bold tracking-widest text-sky">ESCOLA SUPERIOR DE JORNALISMO</p>
        <p className="text-[9px] font-bold tracking-widest text-navy-900/50">DIRECÇÃO CIENTÍFICO E PEDAGÓGICA · DEPARTAMENTO PEDAGÓGICO</p>
        <h3 className="font-serif font-bold text-lg sm:text-xl text-navy-900 leading-tight">{titulo}</h3>
        <p className="mt-0.5 text-[11px] text-navy-900/50">
          Ano lectivo {ANO_LECTIVO}
          {semestre ? ` · ${semestre}º Semestre` : ""} · {regime === "diurno" ? "Diurno (laboral)" : "Pós-laboral"}
        </p>
        <p className="text-xs text-navy-900/70">
          Curso: <strong>{curso}</strong>
          {ano ? ` · ${ano}º Ano` : ""} · Disciplina: <strong>{cadeira}</strong>
          {docente ? <> · Docente: <strong>{docente}</strong></> : null}
        </p>
      </div>
    </div>
  );
}
