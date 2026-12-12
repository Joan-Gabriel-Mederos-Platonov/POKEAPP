import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import TypeChart from "./TypeChart";

export const metadata: Metadata = { title: "Tabla de tipos" };

export default function TypesPage() {
  return (
    <main className="container">
      <PageHeader group="Enciclopedia" title="Tabla de tipos">Tabla actual (desde la 6ª generación). Filas: tipo del ataque. Columnas: tipo del Pokémon que lo recibe.</PageHeader>
      <TypeChart />
    </main>
  );
}
