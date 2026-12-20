"use client";

import { useEffect, useState } from "react";
import { LogIn } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { clearPerfilActual } from "@/lib/auth-perfil";
import { eDono } from "@/lib/gestao-auth";

let eu: Promise<string> | null = null;
/** Id do super admin com sessão aberta, ou vazio */
const donoActual = () =>
  (eu ??= createBrowserSupabase()
    .auth.getUser()
    .then(({ data }) => (eDono(data.user) ? data.user!.id : "")));

/** Botão «Entrar como» nas listas de contas: só o super admin o vê */
export default function EntrarComo({ id, tamanho = 14 }: { id: string | null | undefined; tamanho?: number }) {
  const [dono, setDono] = useState("");
  useEffect(() => {
    void donoActual().then(setDono);
  }, []);
  if (!dono || !id || id === dono) return null;

  const entrar = async () => {
    const res = await fetch("/api/impersonar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    const d = await res.json().catch(() => null);
    if (!res.ok) return window.alert(d?.error || "Não foi possível entrar nesta conta");
    clearPerfilActual();
    window.location.href = d.destino;
  };

  return (
    <button type="button" title="Entrar como" aria-label="Entrar como" onClick={() => void entrar()} className="shrink-0 p-1.5 text-leaf hover:bg-leaf/10 transition-colors">
      <LogIn size={tamanho} />
    </button>
  );
}
