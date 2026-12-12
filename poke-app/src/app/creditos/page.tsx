import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";

export const metadata: Metadata = { title: "Créditos" };

const ROWS: [string, string][] = [
  ["Datos de Pokémon, sprites e ilustraciones", "PokeAPI (pokeapi.co) y su repositorio de sprites. Los Pokémon y sus imágenes son de Nintendo, Game Freak y The Pokémon Company."],
  ["Gritos de los Pokémon", "Repositorio PokeAPI/cries (github.com/PokeAPI/cries). Se cargan al momento, no se alojan aquí. Son de Nintendo / Game Freak."],
  ["Animaciones de los combates", "Pokémon Showdown (cliente, de Guangcong Luo y colaboradores): las animaciones de src/lib/battle/sd/ están adaptadas de su código, licenciado bajo AGPL-3.0; este proyecto es público y su código fuente está disponible en GitHub bajo esa misma licencia para esas partes. Las imágenes de efectos son CC0. El formato de la interfaz de combate (etiquetas, descripciones, panel de campo, registro) sigue el del cliente."],
  ["Imágenes de efectos con otra licencia", "icicle.png y lightning.png de Clint Bellanger (GPL/CC-BY-SA 3.0, opengameart.org); rocks.png, rock1.png y rock2.png de «Gilad» (GPLv3)."],
  ["Motor de combate", "@pkmn/sim y @pkmn/randoms (licencia MIT), basados en Pokémon Showdown."],
  ["Música y sonidos de los ataques", "Creados para Poke KBT con Web Audio (sin archivos)."],
];

export default function CreditsPage() {
  return (
    <main className="container">
      <PageHeader group="Comunidad" title="Créditos">Poke KBT es un proyecto de fans, sin ánimo de lucro y sin relación con Nintendo, Game Freak ni The Pokémon Company.</PageHeader>
      <section className="panel panel-pad">
        {ROWS.map(([t, d]) => <p key={t} style={{ margin: "0 0 12px" }}><b>{t}.</b> <span className="muted">{d}</span></p>)}
      </section>
    </main>
  );
}
