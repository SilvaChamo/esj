"use client";

import { useEffect, useState } from "react";
import { getCurriculoPorCurso } from "@/lib/curriculo";
import type { CursoDocenciaSlug } from "@/lib/docencia";

type Atribuicao = { curso: string; codigo: string; nome: string; docente: string };

/** Vale a atribuição feita na conta do docente; sem ela, o nome que o plano do curso já trazia */
/** `versao`: ao mudar, volta a ler (depois de gravar docentes) */
export function useDocentesDasCadeiras(versao?: unknown) {
  const [lista, setLista] = useState<Atribuicao[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    fetch("/api/docentes-cadeiras")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => (d ? setLista(d.atribuicoes) : setFalhou(true)))
      .catch(() => setFalhou(true));
  }, [versao]);
  return (curso: string, cadeira: { codigo: string; nome: string }) => {
    if (!lista) return falhou ? "—" : "…";
    const doCurso = lista.filter((a) => a.curso === curso);
    let achadas = doCurso.filter((a) => a.codigo === cadeira.codigo);
    if (!achadas.length) achadas = doCurso.filter((a) => a.nome === cadeira.nome);
    if (achadas.length) return Array.from(new Set(achadas.map((a) => a.docente))).join(" · ");
    const plano = getCurriculoPorCurso(curso as CursoDocenciaSlug, "diurno") ?? [];
    return (plano.find((c) => c.nome === cadeira.nome) ?? plano.find((c) => c.codigo === cadeira.codigo))?.docente || "Por atribuir";
  };
}
