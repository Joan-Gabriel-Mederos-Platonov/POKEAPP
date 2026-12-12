import type { Metadata } from "next";
import "../comunidad.css";
import PageHeader from "@/components/PageHeader";
import Calendar from "./Calendar";

export const metadata: Metadata = { title: "Calendario del grupo" };

export default function CalendarPage() {
  return (
    <main className="container">
      <PageHeader group="Comunidad" title="Calendario del grupo">Quedadas, torneos y retos del equipo KBT. Cualquier miembro puede crear un evento y apuntarse; una hora antes se avisa por Discord. Todas las horas son de Canarias.</PageHeader>
      <Calendar />
    </main>
  );
}
