"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { aVerComo, voltarSeImpersonar } from "@/lib/impersonar-cliente";

/** Aparece só enquanto o super admin está como outra conta */
export default function BarraImpersonar() {
  const [email, setEmail] = useState("");
  const [aSair, setASair] = useState(false);
  const pathname = usePathname();
  useEffect(() => setEmail(aVerComo()), [pathname]);
  if (!email) return null;
  return (
    <div className="fixed bottom-3 left-1/2 z-[300] flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-3 lg:left-3 lg:bottom-[76px] lg:w-[calc(var(--lateral-actual,264px)-24px)] lg:translate-x-0 lg:justify-between bg-navy-900 py-1.5 pl-4 pr-1.5 text-white shadow-lg">
      <span className="min-w-0 truncate text-xs">A ver como {email}</span>
      <button type="button" onClick={() => { setASair(true); void voltarSeImpersonar(); }} disabled={aSair} className="h-9 shrink-0 whitespace-nowrap bg-sky px-4 text-xs font-bold text-white disabled:opacity-70">
        {aSair ? "A voltar…" : "Voltar"}
      </button>
    </div>
  );
}
