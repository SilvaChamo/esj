"use client";

/** Nota do exame de admissão: grava ao sair do campo, só se mudou */
export default function CampoNotaAdmissao({
  id,
  campo,
  valor,
  rotulo,
  onGravado,
  onErro,
}: {
  id: string;
  campo: "nota_portugues" | "nota_historia";
  valor: number | string;
  rotulo: string;
  onGravado: () => void;
  onErro: (m: string) => void;
}) {
  const gravar = async (input: HTMLInputElement) => {
    const novo = input.value;
    if (novo === "") input.value = String(Number(valor));
    if (novo === "" || Number(novo) === Number(valor)) return;
    const res = await fetch("/api/docencia-admissao", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, campo, valor: Number(novo) }),
    }).catch(() => null);
    if (res?.ok) return onGravado();
    input.value = String(Number(valor));
    onErro((await res?.json().catch(() => null))?.error || "Não foi possível gravar a nota");
  };

  return (
    <input
      key={`${id}-${valor}`}
      type="number"
      min={0}
      max={20}
      step={0.1}
      defaultValue={Number(valor)}
      aria-label={rotulo}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      onBlur={(e) => void gravar(e.currentTarget)}
      className="w-16 border border-navy-100 bg-white px-1 py-1 text-xs text-center tabular-nums outline-none focus:border-sky"
    />
  );
}
