// Poke KBT · src/app/manifest.ts
// Datos para instalar la web como app (móvil y ordenador).
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Poke KBT",
    short_name: "Poke KBT",
    description: "La web privada de Pokémon del equipo KBT: Pokédex, combates, Nuzlocke y juegos.",
    lang: "es",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0c0b14",
    theme_color: "#0c0b14",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
