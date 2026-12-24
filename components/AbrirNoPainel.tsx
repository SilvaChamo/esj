"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { supabaseUrl } from "@/lib/supabase-env";

/** Páginas e ficheiros nossos; um site de terceiros recusa abrir numa moldura, por isso segue noutro separador. */
function nosso(href: string) {
  try {
    const u = new URL(href, window.location.href);
    return u.origin === window.location.origin || u.origin === new URL(supabaseUrl()).origin ? u.href : "";
  } catch {
    return "";
  }
}

/**
 * Regra do projecto: nada do que se visita a partir de um painel abre fora dele.
 * Apanha as ligações «novo separador» e o window.open e mostra-os por cima do conteúdo, com o menu à vista.
 */
export default function AbrirNoPainel() {
  const [url, setUrl] = useState("");
  const [esquerda, setEsquerda] = useState(0);

  useEffect(() => {
    const abrir = (href: string) => {
      setEsquerda(document.querySelector(".painel-conteudo")?.getBoundingClientRect().left ?? 0);
      setUrl(href);
    };
    const clique = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a[target=_blank]");
      // Os «download» descarregam; não são uma visita
      if (!a || a.hasAttribute("download") || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const href = nosso(a.getAttribute("href") || "");
      if (!href) return;
      e.preventDefault();
      abrir(href);
    };
    const original = window.open;
    window.open = (href, ...resto) => {
      const interno = href ? nosso(String(href)) : "";
      if (!interno) return original.call(window, href, ...resto);
      abrir(interno);
      return null;
    };
    document.addEventListener("click", clique, true);
    return () => {
      window.open = original;
      document.removeEventListener("click", clique, true);
    };
  }, []);

  if (!url) return null;
  return (
    <div className="fixed bottom-0 right-0 top-16 z-[150] flex flex-col bg-white lg:top-0" style={{ left: esquerda }}>
      <div className="flex justify-end border-b border-navy-100 px-4 py-2">
        <button type="button" onClick={() => setUrl("")} className="inline-flex items-center gap-1 text-xs font-bold text-navy-900">
          <X size={16} /> Fechar
        </button>
      </div>
      <iframe src={url} title="Documento" className="min-h-0 w-full flex-1 border-0" />
    </div>
  );
}
