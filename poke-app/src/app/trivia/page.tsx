import type { Metadata } from "next";
import "../comunidad.css";
import PageHeader from "@/components/PageHeader";
import Trivia from "./Trivia";

export const metadata: Metadata = { title: "Trivia semanal" };

export default function TriviaPage() {
  return (
    <main className="container">
      <PageHeader group="Comunidad" title="Trivia semanal">Cinco preguntas Pokémon, las mismas para todo el grupo durante la semana. Solo tienes un intento: piénsalo bien. Las preguntas cambian cada lunes (hora de España).</PageHeader>
      <Trivia />
    </main>
  );
}
