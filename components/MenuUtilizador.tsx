"use client";

import { useState } from "react";
import { ChevronDown, ExternalLink, KeyRound, LayoutDashboard, LogOut, UserRound } from "lucide-react";

/** Menu da conta na barra de cima dos painéis */
export default function MenuUtilizador({ email, onPainel, onSair }: { email: string; onPainel: () => void; onSair: () => void }) {
  const [aberto, setAberto] = useState(false);
  const item = "w-full flex items-center gap-2.5 px-3 py-2 text-[12px] text-left text-white/80 hover:bg-white/10 hover:text-white";

  return (
    <div className="relative" onKeyDown={(e) => e.key === "Escape" && setAberto(false)}>
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-label="Conta do utilizador"
        aria-haspopup="menu"
        aria-expanded={aberto}
        className="h-11 px-1 flex items-center justify-center gap-1 text-white/80 hover:text-white transition-colors"
      >
        <UserRound size={22} />
        <ChevronDown size={16} className={`transition-transform ${aberto ? "rotate-180" : ""}`} />
      </button>
      {aberto && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setAberto(false)} />
          <div role="menu" className="absolute right-0 top-full z-20 mt-2 w-52 bg-navy-900 border border-white/10 rounded shadow-lg py-1">
            <p className="px-3 py-2 text-[11px] text-white/50 truncate border-b border-white/10">{email || "Utilizador"}</p>
            <button
              type="button"
              role="menuitem"
              className={item}
              onClick={() => {
                setAberto(false);
                onPainel();
              }}
            >
              <LayoutDashboard size={14} className="shrink-0" /> Painel
            </button>
            <a role="menuitem" href="/" target="_blank" rel="noopener noreferrer" className={item} onClick={() => setAberto(false)}>
              <ExternalLink size={14} className="shrink-0" /> Ver o sítio
            </a>
            <a role="menuitem" href="/redefinir-senha" className={item}>
              <KeyRound size={14} className="shrink-0" /> Alterar a senha
            </a>
            <button type="button" role="menuitem" className={`${item} border-t border-white/10`} onClick={onSair}>
              <LogOut size={14} className="shrink-0" /> Sair
            </button>
          </div>
        </>
      )}
    </div>
  );
}
