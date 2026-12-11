import type { Metadata } from "next";
import TypeChart from "./TypeChart";

export const metadata: Metadata = { title: "Tabla de tipos" };

export default function TypesPage() {
  return (
    <main className="container">
      <div className="label">Enciclopedia</div>
      <h1 style={{ margin: "6px 0 6px" }}>Tabla de tipos</h1>
      <p className="muted" style={{ marginTop: 0 }}>Tabla actual (desde la 6ª generación). Filas: tipo del ataque. Columnas: tipo del Pokémon que lo recibe.</p>
      <TypeChart />
    </main>
  );
}
