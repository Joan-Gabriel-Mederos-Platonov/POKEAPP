import type { Metadata } from "next";
import Trivia from "./Trivia";

export const metadata: Metadata = { title: "Trivia semanal" };

export default function TriviaPage() {
  return (
    <main className="container">
      <div className="label">Cada lunes, preguntas nuevas</div>
      <h1 style={{ margin: "6px 0 8px" }}>Trivia semanal</h1>
      <p className="muted" style={{ marginTop: 0 }}>Cinco preguntas Pokémon, las mismas para todo el grupo durante la semana. Solo tienes un intento: piénsalo bien. Las preguntas cambian cada lunes (hora de España).</p>
      <Trivia />
    </main>
  );
}
