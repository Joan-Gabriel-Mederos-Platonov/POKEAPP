import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import Trades from "./Trades";

export const metadata: Metadata = { title: "Intercambios" };

export default function TradesPage() {
  return (
    <main className="container">
      <PageHeader group="Comunidad" title="Intercambios">Publica qué Pokémon buscas o ofreces. Cuando se cierre el trato, márcalo como cerrado. Los acuerdos se hacen por Discord.</PageHeader>
      <Trades />
    </main>
  );
}
