"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { reduzirImagem } from "@/lib/imagem-assinatura";

/** Fim da pauta, à direita: assinatura do docente (imagem reduzida a menos de 100 KB) e botão «Assinar» */
export default function AssinaturaDocente({ nome }: { nome?: string }) {
  const [imagem, setImagem] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/docencia-assinatura")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setImagem(d?.imagem ?? null))
      .catch(() => {});
  }, []);
  const carregar = (e: ChangeEvent<HTMLInputElement>) => {
    const ficheiro = e.target.files?.[0];
    e.target.value = "";
    if (!ficheiro) return;
    const leitor = new FileReader();
    leitor.onload = async () => {
      const reduzida = await reduzirImagem(String(leitor.result), ficheiro.type);
      if (!reduzida) return;
      const res = await fetch("/api/docencia-assinatura", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ imagem: reduzida }) });
      if (res.ok) setImagem(reduzida);
    };
    leitor.readAsDataURL(ficheiro);
  };
  return (
    <div className="flex justify-end px-5 py-4">
      <div className="w-fit text-center text-[11px]">
        <p>Assinatura do Docente</p>
        {imagem && <img src={imagem} alt="Assinatura do docente" className="mx-auto mt-2 h-36 w-56 object-contain" />}
        <div className={`mx-auto w-48 border-t border-black ${imagem ? "mt-1" : "mt-8"}`} />
        {nome && <p className="mt-1">{nome}</p>}
        <label className="mt-4 ml-auto flex h-9 w-fit cursor-pointer items-center whitespace-nowrap bg-navy-900 px-4 text-xs font-bold text-white">
          Assinar
          <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={carregar} />
        </label>
      </div>
    </div>
  );
}
