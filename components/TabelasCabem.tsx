"use client";

import { useEffect } from "react";

// Nenhuma tabela atravessa a linha direita da sua caixa: quando as colunas já não encolhem, reduz-se a letra.
// Abaixo de 1024px não se encolhe: a lista fica como no computador e desliza na horizontal (globals.css)
export default function TabelasCabem() {
  useEffect(() => {
    let quadro = 0;
    const ajustar = () => {
      quadro = 0;
      document.querySelectorAll("table").forEach((t) => {
        const caixa = t.parentElement;
        if (!caixa?.clientWidth) return;
        tamanho.observe(caixa);
        t.style.zoom = "";
        t.style.removeProperty("--z");
        // «data-desliza»: a lista não encolhe a letra, desliza
        if (t.dataset.desliza !== undefined) return;
        if (window.innerWidth < 1024) {
          t.style.removeProperty("min-width");
          return;
        }
        t.style.setProperty("min-width", "0", "important");
        const e = getComputedStyle(caixa);
        const cabe = caixa.clientWidth - parseFloat(e.paddingLeft) - parseFloat(e.paddingRight);
        // --z mantém os títulos das colunas do mesmo tamanho em todas as listas; como alargam a tabela, afina-se em poucas voltas
        let z = 1;
        for (let volta = 0; volta < 6 && t.offsetWidth * z > cabe + 1; volta++) {
          z = Math.floor((cabe / t.offsetWidth) * 1000) / 1000;
          t.style.zoom = String(z);
          t.style.setProperty("--z", String(z));
        }
      });
    };
    const pedir = () => {
      quadro ||= requestAnimationFrame(ajustar);
    };
    const tamanho = new ResizeObserver(pedir);
    const conteudo = new MutationObserver(pedir);
    conteudo.observe(document.body, { childList: true, subtree: true, characterData: true });
    document.fonts.ready.then(pedir);
    pedir();
    return () => {
      tamanho.disconnect();
      conteudo.disconnect();
      cancelAnimationFrame(quadro);
    };
  }, []);
  return null;
}
