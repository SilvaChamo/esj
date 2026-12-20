import GestaoDashboard from "@/components/gestao/GestaoDashboard";

export const metadata = { title: "Ficha do estudante | ESJ" };

export default function FichaPage({ params }: { params: { numero: string } }) {
  return <GestaoDashboard ficha={decodeURIComponent(params.numero)} />;
}
