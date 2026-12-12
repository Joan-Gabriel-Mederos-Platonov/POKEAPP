import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import { INDEX } from "@/lib/pokedex-server";
import Shiny from "./Shiny";
import "./shiny.css";

export const metadata: Metadata = { title: "Shiny hunting" };

export default function ShinyPage() {
  const names = Object.fromEntries(INDEX.filter((p) => !p.form).map((p) => [p.id, p.name]));
  return (
    <main className="container">
      <PageHeader group="Jugar" title="Shiny hunting">Cuenta tus encuentros por Pokémon y juego, con la probabilidad de cada método. Puedes llevar varias cacerías a la vez; al conseguir el shiny pasa a tu histórico con tus estadísticas de suerte.</PageHeader>
      <Shiny names={names} />
    </main>
  );
}
