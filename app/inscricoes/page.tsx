import { redirect } from "next/navigation";

// Inscrições abertas: todas as ligações para /inscricoes seguem para o boletim.
export default function InscricoesPage() {
  redirect("/inscricao");
}
