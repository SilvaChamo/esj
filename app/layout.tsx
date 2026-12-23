import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";
import SiteChrome from "@/components/SiteChrome";
import BarraImpersonar from "@/components/BarraImpersonar";
import { loadRedesDoSite } from "@/lib/social-links";
import NewsletterPulse from "@/components/NewsletterPulse";
import TabelasCabem from "@/components/TabelasCabem";
import { SlideProgressProvider } from "@/components/SlideProgressContext";

const libreBaskerville = localFont({
  src: [
    {
      path: "./Libre_Baskerville/LibreBaskerville-VariableFont_wght.ttf",
      weight: "400 700",
      style: "normal",
    },
    {
      path: "./Libre_Baskerville/LibreBaskerville-Italic-VariableFont_wght.ttf",
      weight: "400 700",
      style: "italic",
    },
  ],
  variable: "--font-libre-baskerville",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ESJ | Escola Superior de Jornalismo",
  description:
    "Escola Superior de Jornalismo (ESJ) — instituição pública de ensino superior em Moçambique, desde 2008. Cursos de Jornalismo, Publicidade e Marketing, Relações Públicas e Biblioteconomia e Documentação.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const redes = await loadRedesDoSite();
  return (
    <html lang="pt-MZ">
      <body className={`${libreBaskerville.variable} font-sans bg-cream`}>
        <SlideProgressProvider>
          <SiteChrome redes={redes}>{children}</SiteChrome>
          <BarraImpersonar />
          <NewsletterPulse />
          <TabelasCabem />
        </SlideProgressProvider>
      </body>
    </html>
  );
}
