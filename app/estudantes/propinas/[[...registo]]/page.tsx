import EstudanteDashboard from "@/components/EstudanteDashboard";

export const metadata = { title: "Propinas | ESJ" };

/** Historial de propinas e, com «ano-semestre» no endereço, a página de um pagamento. */
export default function PropinasEstudantePage({ params }: { params: { registo?: string[] } }) {
  return <EstudanteDashboard initialSection="propinas" detalhePropina={params.registo?.[0]} />;
}
