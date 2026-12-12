import type { Metadata } from "next";
import "../../comunidad.css";
import PageHeader from "@/components/PageHeader";
import Shared from "./Shared";

export const metadata: Metadata = { title: "Equipos compartidos" };

export default function SharedTeamsPage() {
  return (
    <main className="container">
      <PageHeader group="Comunidad" title="Equipos compartidos" back={{ href: "/equipos", label: "Teambuilder" }}>Los equipos que los miembros han publicado. Vota los que te gusten y copia cualquiera a tu cuenta para editarlo en el teambuilder.</PageHeader>
      <Shared />
    </main>
  );
}
