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
  docenteEditavel,
  juriEditavel,
}: {
  titulo: string;
  curso: string;
  cadeira?: string;
  ano?: number;
  semestre?: number;
  regime: "diurno" | "pos-laboral";
  docente?: string | null;
  /** Só nas pautas do docente: caixa onde ele escreve o nome que aparece na pauta pública */
  docenteEditavel?: { valor: string; onChange: (v: string) => void; onGuardar: () => void };
  /** Só na pauta de admissão do docente: caixa onde ele escreve o número do júri */
  juriEditavel?: { valor: string; onChange: (v: string) => void; onGuardar: () => void };
}) {
  return (
    <div className="text-black">
      <div className="text-center">
        <img src="/esj-logo-mark.webp" alt="Escola Superior de Jornalismo" className="mx-auto h-16 w-auto object-contain" />
        <p className="mt-2 text-[8px] min-[400px]:text-[9px] sm:text-[11px] font-bold tracking-widest text-sky">ESCOLA SUPERIOR DE JORNALISMO</p>
        <p className="text-[8px] min-[400px]:text-[9px] sm:text-[11px] font-bold tracking-widest text-navy-900/50">DIRECÇÃO CIENTÍFICO E PEDAGÓGICA</p>
        <p className="text-[8px] min-[400px]:text-[9px] sm:text-[11px] font-bold tracking-widest text-navy-900/50">DEPARTAMENTO PEDAGÓGICO</p>
        <p className="pauta-titulo uppercase mt-2 font-serif text-lg sm:text-xl font-bold text-navy-900 leading-tight">{titulo}</p>
      </div>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 sm:!gap-3 text-[9px] min-[380px]:text-[11px] sm:grid-cols-[1fr_auto_1fr] sm:items-start">
        <div className="space-y-0.5 sm:order-1 order-2 text-left">
          <p><strong>CURSO:</strong> {curso.toUpperCase()}</p>
          {ano ? <p><strong>ANO LECTIVO:</strong> {ano}º ANO</p> : null}
          {docenteEditavel ? (
            <p className="flex items-center justify-start gap-1">
              <strong>DOCENTE:</strong>
              <input
                value={docenteEditavel.valor}
                onChange={(e) => docenteEditavel.onChange(e.target.value)}
                onBlur={docenteEditavel.onGuardar}
                placeholder="Escreva o seu nome"
                size={Math.max(docenteEditavel.valor.length, 18)}
                maxLength={80}
                className="w-auto sm:w-56 max-w-full pauta-linha border-0 bg-transparent px-0 py-0 text-[11px] outline-none focus:border-sky"
              />
            </p>
          ) : docente ? <p><strong>DOCENTE:</strong> <span className="underline">{docente}</span></p> : null}
          {juriEditavel && (
            <p className="flex items-center justify-start gap-1">
              <strong>Nº DE JÚRI:</strong>
              <input
                value={juriEditavel.valor}
                onChange={(e) => juriEditavel.onChange(e.target.value)}
                onBlur={juriEditavel.onGuardar}
                placeholder="Escreva o número"
                size={juriEditavel.valor.length || 16}
                maxLength={20}
                className="w-auto sm:w-40 max-w-full pauta-linha border-0 bg-transparent px-0 py-0 text-[11px] outline-none focus:border-sky"
              />
            </p>
          )}
        </div>
        <div className="col-span-2 sm:col-span-1 text-center font-bold sm:order-2 order-1 mb-3 sm:mb-0">
          {cadeira ? <>DISCIPLINA:<p className="mt-0.5 text-xs font-bold leading-[17px]">{cadeira}</p></> : null}
        </div>
        <div className="space-y-0.5 sm:order-3 order-3 justify-self-end text-left">
          <p>ANO LECTIVO - {ANO_LECTIVO}</p>
          {semestre ? <p>{semestre === 2 ? "II" : "I"} - SEMESTRE</p> : null}
          <p className="underline">{regime === "diurno" ? "LABORAL" : "PÓS-LABORAL"}</p>
        </div>
      </div>
    </div>
  );
}
