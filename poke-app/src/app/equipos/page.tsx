import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import { NATURES } from "@/lib/competitive-server";
import TeamBuilder from "./TeamBuilder";

export const metadata: Metadata = { title: "Teambuilder" };

export default function TeamsPage() {
  return (
    <main className="container">
      <PageHeader group="Jugar" title="Teambuilder">Crea equipos de hasta 6 Pokémon con sus movimientos, objeto, habilidad, naturaleza, EVs y Teratipo. Se guardan en tu cuenta y puedes importarlos o exportarlos en el formato de Pokémon Showdown.</PageHeader>
      <TeamBuilder natures={NATURES} />
    </main>
  );
}
