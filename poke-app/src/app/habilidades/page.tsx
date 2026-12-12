import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import abilities from "@/data/abilities.json";
import index from "@/data/pokedex-index.json";
import AbilitiesBrowser from "./AbilitiesBrowser";

export const metadata: Metadata = { title: "Habilidades" };

// Solo los nombres de los Pokémon que tienen alguna habilidad (para no enviar el índice entero).
const NAMES: Record<string, string> = Object.fromEntries((index as { id: number; name: string }[]).map((p) => [p.id, p.name]));

export default function AbilitiesPage() {
  return (
    <main className="container">
      <PageHeader group="Enciclopedia" title="Habilidades">Todas las habilidades con su efecto. Pulsa una para ver qué Pokémon la tienen, normal o como habilidad oculta.</PageHeader>
      <AbilitiesBrowser abilities={abilities as never} names={NAMES} />
    </main>
  );
}
