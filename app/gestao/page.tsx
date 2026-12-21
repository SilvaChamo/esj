import { cookies } from "next/headers";
import GestaoDashboard from "@/components/gestao/GestaoDashboard";

export const metadata = {
  title: "Área de gestão | ESJ",
  description: "Área de gestão do sítio da Escola Superior de Jornalismo.",
};

export default function GestaoPage() {
  // «Entrar como» deixa aqui a secção da conta, para o servidor já a desenhar (sem passar pelo painel inicial)
  return <GestaoDashboard secaoInicial={cookies().get("esj-secao")?.value} />;
}
