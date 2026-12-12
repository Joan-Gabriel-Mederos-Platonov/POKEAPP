import type { Metadata } from "next";
import { NATURES } from "@/lib/competitive-server";
import TeamBuilder from "./TeamBuilder";

export const metadata: Metadata = { title: "Teambuilder" };

export default function TeamsPage() {
  return (
    <main className="container">
      <div className="label">Monta tu equipo</div>
      <h1 style={{ margin: "6px 0 8px" }}>Teambuilder</h1>
      <p className="muted" style={{ marginTop: 0 }}>Crea equipos de hasta 6 Pokémon con sus movimientos, objeto, habilidad, naturaleza, EVs y Teratipo. Se guardan en tu cuenta y puedes importarlos o exportarlos en el formato de Pokémon Showdown.</p>
      <TeamBuilder natures={NATURES} />
    </main>
  );
}
