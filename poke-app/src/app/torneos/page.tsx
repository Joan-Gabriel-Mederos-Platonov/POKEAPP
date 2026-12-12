import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import Torneos from "./Torneos";

export const metadata: Metadata = { title: "Torneos" };

export default function TorneosPage() {
  return (
    <main className="container">
      <PageHeader group="Jugar" title="Torneos">Eliminatorias entre miembros con cuadro. Cada emparejamiento se juega como un combate normal contra tu rival, y el ganador pasa a la siguiente ronda.</PageHeader>
      <Torneos />
    </main>
  );
}
