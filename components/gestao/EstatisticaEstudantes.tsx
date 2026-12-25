"use client";

import { useEffect, useState } from "react";
import { Ban, CheckCircle2, ClipboardList, Hourglass, PauseCircle, Users } from "lucide-react";
import { ANO_LECTIVO } from "@/lib/admissao";
import { CURSOS_DOCENCIA } from "@/lib/docencia";
import { estadoReal, listarSituacaoCompleta, type EstudanteSituacao } from "@/lib/situacao";
import { listarTodasAsPautas, type PautaResumo } from "@/lib/notas";
import Select from "@/components/Select";

export type SeccaoEstudante =
  | "est-situacao"
  | "est-pautas"
  | "est-desistidos"
  | "est-trancados"
  | "est-falta"
  | "est-defenderam";

const ANOS = [1, 2, 3, 4];

/** Barras horizontais de uma só cor: cada uma com o nome e o número à vista. */
function Grafico({ titulo, dados }: { titulo: string; dados: { nome: string; total: number }[] }) {
  const maximo = Math.max(1, ...dados.map((d) => d.total));
  return (
    <div className="bg-white border border-navy-100 p-4 sm:p-6">
      <h3 className="font-serif text-lg md:text-xl lg:text-2xl font-bold text-navy-900">{titulo}</h3>
      <ul className="mt-3 space-y-2">
        {dados.map((d) => (
          <li key={d.nome} title={`${d.nome}: ${d.total}`} className="text-xs text-navy-900/70">
            <div className="flex justify-between gap-3">
              <span>{d.nome}</span>
              <strong className="text-navy-900">{d.total}</strong>
            </div>
            <div className="mt-1 h-2 bg-cream">
              <div className="h-full bg-sky" style={{ width: `${(d.total / maximo) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Os números da escola sobre os estudantes; cada cartão abre a respectiva lista. */
export default function EstatisticaEstudantes({ onGo }: { onGo: (s: SeccaoEstudante) => void }) {
  const [todos, setTodos] = useState<EstudanteSituacao[] | null>(null);
  const [pautas, setPautas] = useState<PautaResumo[] | null>(null);
  const [ano, setAno] = useState(0);

  useEffect(() => {
    listarSituacaoCompleta().then(setTodos).catch(() => setTodos(null));
    listarTodasAsPautas()
      .then((r) => setPautas(r ?? []))
      .catch(() => setPautas(null));
  }, []);

  const rows = todos?.filter((r) => !ano || r.ano === ano) ?? null;
  const contar = (f: (r: EstudanteSituacao) => boolean) => (rows ? rows.filter(f).length : null);
  // Enquanto a base de dados não tiver a coluna da defesa, não há número para mostrar
  const comDefesa = todos?.every((r) => r.defesa !== undefined) ?? false;
  const publicadas = pautas ? pautas.filter((p) => (!ano || p.ano === ano) && p.publicadas >= p.total).length : null;
  const cartoes = [
    { id: "est-situacao" as const, rotulo: "Estudantes", total: rows?.length ?? null, icon: Users, cor: "bg-sky/10 text-sky" },
    { id: "est-pautas" as const, rotulo: "Pautas publicadas", total: publicadas, icon: ClipboardList, cor: "bg-leaf/10 text-leaf" },
    { id: "est-desistidos" as const, rotulo: "Desistidos", total: contar((r) => r.matricula === "desistiu"), icon: Ban, cor: "bg-crimson/10 text-crimson" },
    { id: "est-trancados" as const, rotulo: "Trancaram a inscrição", total: contar((r) => r.matricula === "trancado"), icon: PauseCircle, cor: "bg-amber-500/10 text-amber-600" },
    { id: "est-falta" as const, rotulo: "Falta defender", total: comDefesa ? contar((r) => estadoReal(r).defesa === "falta") : null, icon: Hourglass, cor: "bg-navy-100 text-navy-900" },
    { id: "est-defenderam" as const, rotulo: "Defenderam", total: comDefesa ? contar((r) => estadoReal(r).defesa === "defendeu") : null, icon: CheckCircle2, cor: "bg-leaf/10 text-leaf" },
  ];
  const activo = (r: EstudanteSituacao) => r.matricula !== "trancado" && r.matricula !== "desistiu";

  return (
    <div className="space-y-4">
      <div className="lg:sticky lg:top-16 z-20 -mx-4 sm:-mx-5 -mt-4 sm:-mt-5 bg-navy-50 border-b border-navy-100 !px-4 sm:!px-5 !py-5 flex flex-wrap items-center justify-between gap-3">
        <p className="font-serif text-base font-bold text-navy-900">
          Ano lectivo {ANO_LECTIVO} · {ano ? `${ano}º ano` : "Todos os anos"}
        </p>
        <Select aria-label="Ano" className="esj-field !w-full sm:!w-40" value={ano} onChange={(e) => setAno(Number(e.target.value))}>
          <option value={0}>Todos os anos</option>
          {ANOS.map((a) => (
            <option key={a} value={a}>
              {a}º ano
            </option>
          ))}
        </Select>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {cartoes.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onGo(c.id)}
            className="bg-white border border-navy-100 p-6 flex flex-col items-center text-center hover:border-sky transition-colors"
          >
            <span className={`h-11 w-11 rounded-full ${c.cor} flex items-center justify-center mb-3`}>
              <c.icon size={18} />
            </span>
            <span className="text-2xl font-bold text-navy-900">{c.total ?? "—"}</span>
            <span className="mt-1 text-xs text-navy-900/65">{c.rotulo}</span>
          </button>
        ))}
      </div>

      {rows && (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          <Grafico titulo="Por curso" dados={CURSOS_DOCENCIA.map((c) => ({ nome: c.titulo, total: rows.filter((r) => r.curso === c.slug).length }))} />
          <Grafico titulo="Por ano" dados={ANOS.filter((a) => !ano || a === ano).map((a) => ({ nome: `${a}º ano`, total: rows.filter((r) => r.ano === a).length }))} />
          <Grafico
            titulo="Por ponto de situação"
            dados={[
              { nome: "Activos", total: rows.filter((r) => activo(r) && !estadoReal(r).defesa).length },
              { nome: "Falta defender", total: rows.filter((r) => activo(r) && estadoReal(r).defesa === "falta").length },
              { nome: "Defenderam", total: rows.filter((r) => activo(r) && estadoReal(r).defesa === "defendeu").length },
              { nome: "Trancaram", total: rows.filter((r) => r.matricula === "trancado").length },
              { nome: "Desistiram", total: rows.filter((r) => r.matricula === "desistiu").length },
            ]}
          />
        </div>
      )}
    </div>
  );
}
