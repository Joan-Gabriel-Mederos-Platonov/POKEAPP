import type { Metadata } from "next";
import "../comunidad.css";
import PageHeader from "@/components/PageHeader";
import { INDEX } from "@/lib/pokedex-server";
import { QUIZ_MODES } from "@/lib/quiz";
import Quiz from "./Quiz";
import "./quiz.css";

export const metadata: Metadata = { title: "Adivina el Pokémon" };

export default function QuizPage() {
  const ids = Object.fromEntries(INDEX.filter((p) => !p.form).map((p) => [p.id, p.name]));
  return (
    <main className="container">
      <PageHeader group="Comunidad" title="Adivina el Pokémon">Diez preguntas rápidas por sprite pixelado, borroso o por su grito. Cuenta los aciertos y, si hay empate, el tiempo. Hay un ranking del grupo por modo.</PageHeader>
      <Quiz modes={QUIZ_MODES.map((m) => ({ ...m }))} names={ids} />
    </main>
  );
}
