import BannerInterior from "@/components/BannerInterior";
import EventoAreaClient from "@/components/EventoAreaClient";

export const metadata = {
  title: "Semana da Comunicação e Informação | Eventos ESJ",
  description: "Semana da Comunicação e Informação da ESJ — programa, galeria e edições.",
};

export default function SemanaPage() {
  return (
    <main className="bg-cream min-h-[70vh]">
      <BannerInterior
        kicker="EVENTOS"
        title={
          // No telemóvel reduz-se a letra para o título caber numa linha
          <span className="max-sm:text-[4.2vw]">
            Semana da Comunicação e <span className="text-sky">Informação</span>
          </span>
        }
        description="Actividades, participação estudantil e registo das edições"
      />
      <EventoAreaClient tipo="semana" />
    </main>
  );
}
