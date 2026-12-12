import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import PokedexBrowser from "./PokedexBrowser";

export const metadata: Metadata = { title: "Pokédex" };

export default function PokedexPage() {
  return (
    <main className="container">
      <PageHeader group="Enciclopedia" title="Pokédex">Los 1025 Pokémon de Kanto a Paldea, con formas regionales y megas. Busca por nombre o número y filtra por tipo o generación.</PageHeader>
      <PokedexBrowser />
    </main>
  );
}
