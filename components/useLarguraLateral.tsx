"use client";

import { useEffect, useRef, useState } from "react";

const limitar = (px: number) => Math.min(420, Math.max(200, Math.round(px)));

/** Largura da barra lateral: a do menu mais 20%, ou a que a pessoa escolher a arrastar a margem */
export default function useLarguraLateral(chave: string, encolhida: boolean) {
  const aside = useRef<HTMLElement>(null);
  const escolhida = useRef(0);
  const [largura, setLargura] = useState(260);
  const [aArrastar, setAArrastar] = useState(false);

  useEffect(() => {
    escolhida.current = Number(window.localStorage.getItem(chave)) || 0;
    if (escolhida.current) setLargura(limitar(escolhida.current));
  }, [chave]);

  // Medido a cada desenho: os cursos e os grupos do menu aparecem depois
  useEffect(() => {
    const barra = aside.current;
    if (!barra) return;
    document.documentElement.style.setProperty("--lateral-actual", `${largura}px`);
    if (escolhida.current || encolhida) return;
    const esquerda = barra.getBoundingClientRect().left;
    const fim = (selector: string) =>
      Math.max(
        0,
        ...Array.from(barra.querySelectorAll(selector), (e) => {
          const texto = document.createRange();
          texto.selectNodeContents(e);
          return texto.getBoundingClientRect().right - esquerda;
        })
      );
    const menu = fim("nav span");
    if (menu) setLargura(limitar(Math.max(menu * 1.2, fim(":scope > div:first-child :is(h1, p)") + 21)));
  });

  const guardar = (px: number) => {
    escolhida.current = limitar(px);
    setLargura(escolhida.current);
    window.localStorage.setItem(chave, String(escolhida.current));
  };

  const alca = encolhida ? null : (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Largura da barra lateral"
      aria-valuenow={largura}
      aria-valuemin={200}
      aria-valuemax={420}
      tabIndex={0}
      title="Arraste para mudar a largura"
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setAArrastar(true);
      }}
      onPointerMove={(e) => aArrastar && guardar(e.clientX)}
      onPointerUp={() => setAArrastar(false)}
      onPointerCancel={() => setAArrastar(false)}
      onDoubleClick={() => {
        // volta à largura do menu
        escolhida.current = 0;
        window.localStorage.removeItem(chave);
        setLargura(260);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") guardar(largura - 10);
        if (e.key === "ArrowRight") guardar(largura + 10);
      }}
      className={`hidden lg:block absolute inset-y-0 right-0 w-1.5 cursor-col-resize touch-none hover:bg-sky-300/60 focus-visible:bg-sky-300/60 outline-none ${
        aArrastar ? "bg-sky-300/60" : ""
      }`}
    />
  );

  return { aside, largura, aArrastar, alca };
}
