import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import Ranking from "./Ranking";

export const metadata: Metadata = { title: "Ranking de combates" };

export default function RankingPage() {
  return (
    <main className="container">
      <PageHeader group="Comunidad" title="Ranking de combates">Victorias, derrotas, rachas y Pokémon más usados de cada miembro en los combates entre miembros (también los de torneo). Los combates contra la IA no cuentan.</PageHeader>
      <Ranking />
    </main>
  );
}
