import type { Metadata } from "next";
import PokedexBrowser from "./PokedexBrowser";

export const metadata: Metadata = { title: "Pokédex" };

export default function PokedexPage() {
  return (
    <main className="container">
      <div className="label">Enciclopedia</div>
      <h1 style={{ margin: "6px 0 18px" }}>Pokédex</h1>
      <PokedexBrowser />
    </main>
  );
}
