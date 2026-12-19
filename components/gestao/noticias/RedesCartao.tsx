"use client";

// Corpo do cartão «Redes sociais» do formulário: as activas para escolher e as inactivas para activar
import { AtSign, Cloud, Facebook, Film, Instagram, Linkedin, Share2, Twitter, type LucideIcon } from "lucide-react";

export type Rede = "facebook" | "reels" | "instagram" | "linkedin" | "twitter" | "threads" | "bluesky";
export type RedeInfo = { network: Rede; enabled: boolean; configured: boolean; shared: boolean };
export type Partilha = { metricool: { configured: boolean; error: string | null }; networks: RedeInfo[] };

export const REDES: Record<Rede, { nome: string; icone: LucideIcon; cor: string }> = {
  facebook: { nome: "Facebook (Página)", icone: Facebook, cor: "#1877F2" },
  reels: { nome: "Facebook Reels", icone: Film, cor: "#1877F2" },
  instagram: { nome: "Instagram", icone: Instagram, cor: "#E4405F" },
  linkedin: { nome: "LinkedIn (Página)", icone: Linkedin, cor: "#0A66C2" },
  twitter: { nome: "X (Twitter)", icone: Twitter, cor: "#000000" },
  threads: { nome: "Threads", icone: AtSign, cor: "#000000" },
  bluesky: { nome: "Bluesky", icone: Cloud, cor: "#0085FF" },
};
export const activa = (n: RedeInfo) => n.enabled && n.configured;

const linha = "flex w-full items-center gap-2 whitespace-nowrap";

export default function RedesCartao({
  partilha,
  marcadas,
  jaPublicada,
  alternar,
  activar,
}: {
  partilha: Partilha;
  marcadas: Rede[];
  jaPublicada: boolean;
  alternar: (n: Rede) => void;
  activar: (n: Rede) => void;
}) {
  const activas = partilha.networks.filter(activa);
  // Os Reels não passam pela Metricool: sem os dados da Página não há o que activar
  const inactivas = partilha.networks.filter((n) => !activa(n) && (n.network !== "reels" || n.configured));
  return (
    <>
      {activas.length === 0 && <p>Ainda não há redes activas</p>}
      {activas.map((n) => {
        const { nome, icone: Icone, cor } = REDES[n.network];
        return (
          <label key={n.network} className={`${linha} ${n.shared ? "cursor-not-allowed" : "cursor-pointer"}`}>
            <input type="checkbox" disabled={n.shared} checked={marcadas.includes(n.network)} onChange={() => alternar(n.network)} />
            <Icone className="h-4 w-4 shrink-0" style={{ color: cor }} />
            <span className="text-[#2c3338]">{nome}</span>
            {n.shared && <span className="ml-auto text-[11px]">Já partilhada</span>}
          </label>
        );
      })}

      {inactivas.length > 0 && (
        <div className="space-y-2 border-t border-[#f0f0f1] pt-2">
          <p className="text-[12px] font-medium text-[#1d2327]">Active mais redes</p>
          {inactivas.map((n) => {
            const { nome, icone: Icone } = REDES[n.network];
            return (
              <div key={n.network} className={linha}>
                <span className="flex items-center gap-2 opacity-60 grayscale">
                  <Icone className="h-4 w-4 shrink-0" />
                  {nome}
                </span>
                {n.configured ? (
                  <button type="button" onClick={() => activar(n.network)} aria-label={`Activar ${nome}`} className="ml-auto text-[12px] font-medium text-[color:var(--cor-principal)]">
                    Activar
                  </button>
                ) : (
                  <a href="/gestao?seccao=redes" target="_blank" rel="noopener noreferrer" aria-label={`Ligar ${nome}`} className="ml-auto text-[12px] font-medium text-[color:var(--cor-principal)]">
                    Ligar
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="space-y-1.5 border-t border-[#f0f0f1] pt-2 text-[12px] empty:hidden">
        {partilha.metricool.error && <p className="text-[#d63638]">{partilha.metricool.error}</p>}
        {!partilha.metricool.configured && (
          <a href="/gestao?seccao=redes" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-[color:var(--cor-principal)] underline">
            <Share2 className="h-3.5 w-3.5 shrink-0" /> Ligar as redes sociais
          </a>
        )}
        {activas.length > 0 && <p>{jaPublicada ? "Notícia já publicada: marque as redes para onde a quer enviar" : "Ao publicar, a notícia segue para as redes marcadas"}</p>}
      </div>
    </>
  );
}
