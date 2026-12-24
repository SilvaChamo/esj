"use client";

import { useEffect, useState } from "react";

type Atribuicao = { curso: string; codigo: string; nome: string; docente: string };

/** A fonte única são as cadeiras atribuídas nas contas de docente; devolve «Por atribuir» quando não há */
export function useDocentesDasCadeiras() {
  const [lista, setLista] = useState<Atribuicao[] | null>(null);
  useEffect(() => {
    fetch("/api/docentes-cadeiras")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setLista(d.atribuicoes))
      .catch(() => {});
  }, []);
  return (curso: string, cadeira: { codigo: string; nome: string }) => {
    if (!lista) return "…";
    const doCurso = lista.filter((a) => a.curso === curso);
    let achadas = doCurso.filter((a) => a.codigo === cadeira.codigo);
    if (!achadas.length) achadas = doCurso.filter((a) => a.nome === cadeira.nome);
    return Array.from(new Set(achadas.map((a) => a.docente))).join(" · ") || "Por atribuir";
  };
}
