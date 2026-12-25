"use client";

import { useEffect, useState } from "react";
import { CURSOS_DOCENCIA } from "@/lib/docencia";

type Pedido = {
  userId: string;
  email: string | null;
  numeroEstudante: string;
  nome: string;
  curso: string;
  regime: string;
  ano: number;
  estado: "pendente" | "recusado";
  naTurma: boolean;
  coincide: boolean;
  ocupado: boolean;
};

function verificacao(p: Pedido) {
  if (p.ocupado) return { texto: "O número já tem outra conta", cor: "text-crimson" };
  if (!p.naTurma) return { texto: "Número novo, fora da lista", cor: "text-amber-600" };
  if (!p.coincide) return { texto: "Na lista, com dados diferentes", cor: "text-amber-600" };
  return { texto: "Na lista, dados iguais", cor: "text-emerald-700" };
}

/** Quem se registou como estudante e espera pela secretaria. */
export default function PedidosEstudantes({ pesquisa = "" }: { pesquisa?: string }) {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [espera, setEspera] = useState("A carregar…");
  const [aviso, setAviso] = useState("");
  const [emCurso, setEmCurso] = useState("");

  const carregar = async () => {
    const res = await fetch("/api/pedidos-estudante");
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setEspera("Não foi possível carregar");
      return setAviso(json.error || "Não foi possível carregar os pedidos");
    }
    setPedidos(json.pedidos);
    setEspera("");
  };

  useEffect(() => {
    void carregar();
  }, []);

  const decidir = async (p: Pedido, acao: "aprovar" | "recusar") => {
    const { userId, numeroEstudante, nome, curso, regime, ano } = p;
    setEmCurso(userId);
    setAviso("");
    const res = await fetch("/api/pedidos-estudante", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, acao, visto: [numeroEstudante, nome, curso, regime, ano] }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) setAviso(json.error || "Não foi possível gravar a decisão");
    await carregar();
    setEmCurso("");
  };

  const termo = pesquisa.trim().toLowerCase();
  const visiveis = pedidos.filter((p) => !termo || `${p.numeroEstudante} ${p.nome}`.toLowerCase().includes(termo));

  const botao = "h-9 px-4 text-xs font-bold rounded disabled:opacity-50";

  return (
    <div className="bg-white border border-navy-100 rounded-lg shadow-sm overflow-hidden">
      <div className="px-4 py-2.5 border-b border-navy-100 bg-cream/40 flex items-center justify-between gap-3">
        <p className="text-xs">Pedidos de estudantes por aprovar</p>
        <span className="text-xs font-semibold text-navy-900/50">
          {visiveis.length} pedido{visiveis.length === 1 ? "" : "s"}
        </span>
      </div>
      {aviso && <p role="alert" className="px-4 py-2 text-[13px] text-crimson">{aviso}</p>}
      {visiveis.length === 0 ? (
        <p className="p-4 text-xs text-navy-900/60">{espera || (termo ? "Nenhum pedido encontrado" : "Sem pedidos por aprovar")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead>
              <tr className="bg-cream border-b-2 border-navy-100 text-navy-900/70 text-[15px] font-bold">
                {["Nº de estudante", "Nome", "Curso", "Regime e ano", "Verificação", "Decisão"].map((c) => (
                  <th key={c} className="px-3 py-2.5 whitespace-nowrap">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-100 text-navy-900">
              {visiveis.map((p, idx) => {
                const v = verificacao(p);
                return (
                  <tr key={p.userId} className={idx % 2 === 1 ? "bg-slate-100/70" : "bg-white"}>
                    <td className="px-3 py-2 font-mono font-bold text-sky whitespace-nowrap">{p.numeroEstudante}</td>
                    <td className="px-3 py-2">
                      {p.nome}
                      <span className="block text-navy-900/50">{p.email}</span>
                    </td>
                    <td className="px-3 py-2">{CURSOS_DOCENCIA.find((c) => c.slug === p.curso)?.titulo || p.curso}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {p.regime === "diurno" ? "Laboral" : "Pós-Laboral"}, {p.ano}.º ano
                    </td>
                    <td className={`px-3 py-2 font-semibold ${v.cor}`}>
                      {p.estado === "recusado" ? "Recusado" : v.texto}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={p.ocupado || emCurso === p.userId}
                          onClick={() => void decidir(p, "aprovar")}
                          className={`${botao} bg-navy-800 hover:bg-crimson text-white`}
                        >
                          Aprovar
                        </button>
                        {p.estado === "pendente" && (
                          <button
                            type="button"
                            disabled={emCurso === p.userId}
                            onClick={() => void decidir(p, "recusar")}
                            className={`${botao} border border-crimson text-crimson hover:bg-crimson hover:text-white`}
                          >
                            Recusar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
