import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import { INDEX } from "@/lib/pokedex-server";
import Silhouettes from "./Silhouettes";

export const metadata: Metadata = { title: "¿Quién es ese Pokémon?" };

export default function SilhouettesPage() {
  const species = INDEX.filter((p) => !p.form).map((p) => ({ id: p.id, name: p.name, gen: p.gen, slug: p.slug }));
  return (
    <main className="container">
      <PageHeader group="Comunidad" title="¿Quién es ese Pokémon?">Escribe el nombre de cualquier Pokémon. Si aciertas, su silueta se ilumina en el mapa. Da igual el orden, las mayúsculas o las tildes. Tu progreso se guarda en tu cuenta.</PageHeader>
      <Silhouettes species={species} />
    </main>
  );
}
