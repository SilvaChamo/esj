import type { ReactNode } from "react";
import BannerInteriorRodape from "@/components/BannerInteriorRodape";

export default function BannerInterior({
  kicker,
  title,
  description,
  actions,
  compact,
  printHidden,
  busca = true,
  imagem,
  voltar = true,
  secao,
  descricaoLarga,
}: {
  kicker?: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  compact?: boolean;
  printHidden?: boolean;
  /** Mostrar pesquisa no banner. Desligar em páginas só de leitura. */
  busca?: boolean;
  /** Foto de fundo do banner (estática, sem slide). Substitui o fundo navy liso. */
  imagem?: string;
  /** Mostrar o link "Voltar". Desligar quando o banner não precisa dele. */
  voltar?: boolean;
  /** Limita a pesquisa deste banner à secção do site onde se encontra (ex: "Notícias"). */
  secao?: string;
  /** Descrição em coluna mais larga (768px em vez de 512px). */
  descricaoLarga?: boolean;
}) {
  const conteudo = (
    <div className="text-center">
      {kicker ? (
        <p className="text-leaf font-bold tracking-widest text-xs md:text-sm mb-3 uppercase">
          {kicker}
        </p>
      ) : null}
      {title ? (
        <h1
          className={`font-serif font-bold leading-tight ${typeof title === "string" && title.length > 28 && title.length <= 40 ? "text-[clamp(13px,4.2vw,24px)]" : "text-[clamp(18px,5.2vw,24px)]"} sm:text-3xl lg:text-4xl ${
            compact ? "sm:whitespace-nowrap" : ""
          }`}
        >
          {title}
        </h1>
      ) : null}
      {description ? (
        <div
          className={`mx-auto mt-3 text-white/70 text-sm sm:text-[15px] lg:text-base leading-relaxed ${
            descricaoLarga ? "max-w-3xl" : compact ? "max-w-lg" : "max-w-2xl"
          }`}
        >
          {description}
        </div>
      ) : null}
    </div>
  );

  return (
    <div className={printHidden ? "print:hidden" : undefined}>
      <BannerInteriorRodape
        actions={actions}
        busca={busca}
        compact={compact}
        imagem={imagem}
        voltar={voltar}
        secao={secao}
      >
        {conteudo}
      </BannerInteriorRodape>
    </div>
  );
}
