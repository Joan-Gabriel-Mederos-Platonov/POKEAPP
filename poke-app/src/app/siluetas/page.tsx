import type { Metadata } from "next";
import { INDEX } from "@/lib/pokedex-server";
import Silhouettes from "./Silhouettes";

export const metadata: Metadata = { title: "¿Quién es ese Pokémon?" };

export default function SilhouettesPage() {
  const species = INDEX.filter((p) => !p.form).map((p) => ({ id: p.id, name: p.name, gen: p.gen, slug: p.slug }));
  return (
    <main className="container">
      <div className="label">Hazte con todos</div>
      <h1 style={{ margin: "6px 0 8px" }}>¿Quién es ese Pokémon?</h1>
      <p className="muted" style={{ marginTop: 0 }}>Escribe el nombre de cualquier Pokémon. Si aciertas, su silueta se ilumina en el mapa. Da igual el orden, las mayúsculas o las tildes. Tu progreso se guarda en tu cuenta.</p>
      <Silhouettes species={species} />
    </main>
  );
}
