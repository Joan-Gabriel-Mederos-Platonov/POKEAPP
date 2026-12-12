import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import Lobby from "./Lobby";

export const metadata: Metadata = { title: "Salas de Nuzlocke" };

export default function NuzlockePage() {
  return (
    <main className="container">
      <PageHeader group="Jugar" title="Salas de Nuzlocke">Crea una sala para vuestro reto, comparte el código y llevad cada uno vuestro equipo, caja, cementerio, vidas y medallas. Todo se ve en directo.</PageHeader>
      <Lobby />
    </main>
  );
}
