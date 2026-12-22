"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { Upload } from "lucide-react";
import { dataPorExtenso } from "@/components/PautaPapel";
import { reduzirImagem } from "@/lib/imagem-assinatura";

/** Fim da pauta, à direita, como o bloco do docente na pauta que o Director vê: imagem da assinatura (reduzida a menos de 100 KB), linha e nome; «Carregar assinatura» enquanto não há imagem, ícone para a substituir ao passar o rato */
export default function AssinaturaDocente({ nome, data }: { nome?: string; data?: string }) {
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
        {data && <p className="font-bold">Maputo, {dataPorExtenso(data)}</p>}
        <p>Assinatura do Docente</p>
        {imagem && (
          <div className="group relative mx-auto mt-2 h-36 w-56">
            <img src={imagem} alt="Assinatura do docente" className="h-full w-full object-contain" />
            <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100 print:hidden">
              <label title="Substituir assinatura" className="inline-flex h-7 w-7 cursor-pointer items-center justify-center border border-navy-100 bg-white text-sky hover:text-crimson">
                <Upload size={14} />
                <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={carregar} />
              </label>
            </div>
          </div>
        )}
        {!imagem && (
          <div className="mt-2 print:hidden">
            <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-[11px] text-sky hover:underline">
              <Upload size={14} />
              Carregar assinatura
              <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={carregar} />
            </label>
          </div>
        )}
        <div className={`mx-auto w-48 border-t border-black pt-1 ${imagem ? "mt-1" : "mt-6"}`}>{nome}</div>
      </div>
    </div>
  );
}
